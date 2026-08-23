import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Almacenamiento de las evidencias en Supabase Storage.
 *
 * El archivo viaja del navegador directo a Supabase, no a través de la
 * plataforma: las funciones de Vercel rechazan peticiones de más de 4,5 MB, y
 * un video de un minuto pesa bastante más que eso. El servidor solo firma el
 * permiso de subida y guarda la ruta.
 */

export const EVIDENCE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "evidencias";

function config() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export function storageConfigured(): boolean {
  return config() !== null;
}

function client() {
  const settings = config();
  if (!settings) throw new StorageNotConfiguredError();
  return createClient(settings.url, settings.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export class StorageNotConfiguredError extends Error {
  constructor() {
    super(
      "El almacenamiento de evidencias no está configurado. " +
        "Falta definir SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
}

/** Permiso temporal para que el navegador suba un archivo a esa ruta. */
export async function createUploadTicket(path: string) {
  const { data, error } = await client()
    .storage.from(EVIDENCE_BUCKET)
    .createSignedUploadUrl(path);

  if (error || !data) {
    throw new Error(error?.message ?? "No pudimos preparar la subida del archivo.");
  }

  const settings = config()!;
  // `signedUrl` llega relativa en algunas versiones del SDK; se normaliza aquí
  // para que el navegador reciba siempre una dirección completa.
  const signedUrl = data.signedUrl.startsWith("http")
    ? data.signedUrl
    : `${settings.url}/storage/v1${data.signedUrl.startsWith("/") ? "" : "/"}${data.signedUrl}`;

  return { path: data.path, token: data.token, signedUrl };
}

export async function deleteObject(path: string) {
  const { error } = await client().storage.from(EVIDENCE_BUCKET).remove([path]);
  if (error) throw new Error(error.message);
}

/** URL pública del archivo. El bucket debe estar marcado como público. */
export function publicUrl(path: string): string {
  const settings = config();
  if (!settings) return "";
  return `${settings.url}/storage/v1/object/public/${EVIDENCE_BUCKET}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

/** El navegador necesita la URL base y el bucket para subir con el permiso. */
export function publicStorageSettings() {
  const settings = config();
  return settings ? { url: settings.url, bucket: EVIDENCE_BUCKET } : null;
}
