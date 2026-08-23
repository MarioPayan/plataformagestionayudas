import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Almacenamiento de las evidencias en Supabase Storage.
 *
 * El archivo viaja del navegador directo a Supabase, no a través de la
 * plataforma: las funciones de Vercel rechazan peticiones de más de 4,5 MB, y
 * un video de un minuto pesa bastante más que eso. El servidor solo firma el
 * permiso de subida y guarda la ruta.
 */

export const EVIDENCE_BUCKET = (process.env.SUPABASE_STORAGE_BUCKET || "evidencias").trim();

/** Tope del bucket: igual al máximo de un video. */
const BUCKET_SIZE_LIMIT = 50 * 1024 * 1024;

/**
 * Error con una explicación que se le puede mostrar a quien actualiza las
 * ayudas. `detail` guarda el mensaje crudo de Supabase para el registro.
 */
export class StorageError extends Error {
  detail?: string;
  constructor(message: string, detail?: string) {
    super(message);
    this.detail = detail;
  }
}

export class StorageNotConfiguredError extends StorageError {
  constructor() {
    super(
      "El almacenamiento de evidencias no está configurado. " +
        "Falta definir SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
}

type Config = { url: string; key: string };

/**
 * Lee y revisa la configuración. Los errores frecuentes al copiar y pegar se
 * detectan aquí, para no perseguirlos después dentro de una respuesta HTTP.
 */
function readConfig(): Config {
  const rawUrl = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!rawUrl || !key) throw new StorageNotConfiguredError();

  const url = rawUrl.replace(/\/+$/, "");

  if (url.startsWith("postgres")) {
    throw new StorageError(
      "SUPABASE_URL tiene la conexión de la base de datos, no la dirección del proyecto. " +
        "Copia la Project URL de Supabase (Project Settings → API), que se ve como " +
        "https://xxxxx.supabase.co",
    );
  }
  if (!/^https?:\/\//.test(url)) {
    throw new StorageError(
      `SUPABASE_URL debe empezar por https:// y se ve como https://xxxxx.supabase.co (llegó "${url}").`,
    );
  }
  // Se compara el puerto de verdad: buscar ":5432" dentro del texto haría que
  // una dirección con puerto 54321 se tomara por la de la base de datos.
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new StorageError(`SUPABASE_URL no es una dirección válida (llegó "${url}").`);
  }
  if (parsed.hostname.includes("pooler.supabase.com") || ["5432", "6543"].includes(parsed.port)) {
    throw new StorageError(
      "SUPABASE_URL apunta al servidor de la base de datos. La que se necesita es la " +
        "Project URL (Project Settings → API), que se ve como https://xxxxx.supabase.co",
    );
  }
  if (key.length < 40) {
    throw new StorageError(
      "SUPABASE_SERVICE_ROLE_KEY parece incompleta. Copia la clave service_role entera " +
        "desde Project Settings → API.",
    );
  }

  // Solo interesa el dominio del proyecto. Supabase muestra la dirección en
  // varios lugares y a veces se copia con la ruta de una API pegada al final
  // (.../rest/v1, .../auth/v1); dejarla ahí produce rutas inválidas al subir.
  return { url: parsed.origin, key };
}

export function storageConfigured(): boolean {
  try {
    readConfig();
    return true;
  } catch {
    return false;
  }
}

function client(): SupabaseClient {
  const { url, key } = readConfig();
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Traduce los fallos habituales de Supabase a algo accionable. */
function explain(rawMessage: string): string {
  const message = rawMessage.toLowerCase();

  if (message.includes("bucket not found") || message.includes("not_found")) {
    return `No existe un bucket llamado "${EVIDENCE_BUCKET}" en Supabase. Créalo en Storage → New bucket, con ese nombre exacto y marcado como Public.`;
  }
  if (
    message.includes("jwt") ||
    message.includes("invalid api key") ||
    message.includes("unauthorized") ||
    message.includes("401")
  ) {
    return "Supabase rechazó la clave. Verifica que SUPABASE_SERVICE_ROLE_KEY sea la clave service_role (no la anon) y que corresponda a este proyecto.";
  }
  if (message.includes("row-level security") || message.includes("violates")) {
    return "Supabase bloqueó la operación por permisos. Suele pasar cuando se usó la clave anon en vez de la service_role.";
  }
  if (message.includes("payload too large") || message.includes("exceeded the maximum")) {
    return `El archivo supera el tope del bucket "${EVIDENCE_BUCKET}". Súbelo en Storage → Configuration a 50 MB.`;
  }
  if (message.includes("fetch failed") || message.includes("enotfound") || message.includes("network")) {
    return "No pudimos conectarnos a Supabase. Revisa que SUPABASE_URL sea la Project URL correcta.";
  }
  return `Supabase respondió: ${rawMessage}`;
}

/**
 * Se asegura de que el bucket exista y sea público. Si falta, lo crea: es
 * preferible a dejar la subida rota esperando un paso manual.
 */
let bucketVerificado = false;

export async function ensureBucket(): Promise<void> {
  if (bucketVerificado) return;

  const supabase = client();
  const { data, error } = await supabase.storage.getBucket(EVIDENCE_BUCKET);

  if (data && !error) {
    bucketVerificado = true;
    return;
  }

  const { error: creationError } = await supabase.storage.createBucket(EVIDENCE_BUCKET, {
    public: true,
    fileSizeLimit: BUCKET_SIZE_LIMIT,
  });

  // Si otro proceso lo creó primero, damos el paso por bueno.
  if (creationError && !/already exists/i.test(creationError.message)) {
    throw new StorageError(explain(creationError.message), creationError.message);
  }

  bucketVerificado = true;
}

/** Permiso temporal para que el navegador suba un archivo a esa ruta. */
export async function createUploadTicket(path: string) {
  await ensureBucket();

  const { data, error } = await client()
    .storage.from(EVIDENCE_BUCKET)
    .createSignedUploadUrl(path);

  if (error) throw new StorageError(explain(error.message), error.message);
  if (!data?.signedUrl) {
    throw new StorageError("Supabase no devolvió la dirección para subir el archivo.");
  }

  const { url } = readConfig();
  // `signedUrl` llega relativa en algunas versiones del SDK; se normaliza aquí
  // para que el navegador reciba siempre una dirección completa.
  const signedUrl = data.signedUrl.startsWith("http")
    ? data.signedUrl
    : `${url}/storage/v1${data.signedUrl.startsWith("/") ? "" : "/"}${data.signedUrl}`;

  return { path: data.path, token: data.token, signedUrl };
}

export async function deleteObject(path: string) {
  const { error } = await client().storage.from(EVIDENCE_BUCKET).remove([path]);
  if (error) throw new StorageError(explain(error.message), error.message);
}

/** URL pública del archivo. El bucket debe estar marcado como público. */
export function publicUrl(path: string): string {
  let settings: Config;
  try {
    settings = readConfig();
  } catch {
    return "";
  }
  return `${settings.url}/storage/v1/object/public/${EVIDENCE_BUCKET}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

/**
 * Revisa la configuración paso por paso y devuelve una lista legible. Sirve
 * para saber qué falta sin tener que leer registros del servidor.
 */
export async function diagnose(): Promise<{ ok: boolean; pasos: { paso: string; ok: boolean; detalle?: string }[] }> {
  const pasos: { paso: string; ok: boolean; detalle?: string }[] = [];

  let settings: Config;
  try {
    settings = readConfig();
    pasos.push({ paso: "Variables SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY", ok: true, detalle: settings.url });
  } catch (error) {
    pasos.push({
      paso: "Variables SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY",
      ok: false,
      detalle: error instanceof Error ? error.message : "Configuración inválida",
    });
    return { ok: false, pasos };
  }

  const supabase = client();

  const { data: bucket, error: bucketError } = await supabase.storage.getBucket(EVIDENCE_BUCKET);
  if (bucketError || !bucket) {
    pasos.push({
      paso: `Bucket "${EVIDENCE_BUCKET}"`,
      ok: false,
      detalle: bucketError ? explain(bucketError.message) : "No se encontró.",
    });
    return { ok: false, pasos };
  }
  pasos.push({ paso: `Bucket "${EVIDENCE_BUCKET}"`, ok: true });
  pasos.push({
    paso: "El bucket es público",
    ok: bucket.public === true,
    detalle: bucket.public ? undefined : "Márcalo como Public para que las fotos se puedan ver.",
  });

  const { error: signError } = await supabase.storage
    .from(EVIDENCE_BUCKET)
    .createSignedUploadUrl(`diagnostico/${Date.now()}.txt`);
  pasos.push({
    paso: "Permiso de subida",
    ok: !signError,
    detalle: signError ? explain(signError.message) : undefined,
  });

  return { ok: pasos.every((p) => p.ok), pasos };
}
