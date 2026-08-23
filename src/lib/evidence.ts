/**
 * Reglas de las evidencias (fotos y videos de las entregas).
 *
 * Este archivo lo comparten el navegador y el servidor: el navegador avisa
 * antes de subir y el servidor vuelve a comprobar, porque una validación que
 * solo vive en el navegador no protege nada.
 */

export const MAX_EVIDENCE_PER_LOCATION = 10;

/** 10 MB por foto: las fotos se reducen en el navegador antes de subir. */
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/**
 * 50 MB por video, que es el tope de un archivo en el plan gratuito de
 * Supabase. Alcanza para cerca de un minuto grabado con un celular.
 */
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

/** Al reducir una foto: lado mayor y calidad del JPEG resultante. */
export const PHOTO_MAX_SIDE = 1920;
export const PHOTO_QUALITY = 0.82;

export const PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/heic",
  "image/heif",
];

export const VIDEO_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/ogg",
  "video/3gpp",
  "video/x-matroska",
  "video/x-msvideo",
  "video/mpeg",
];

/** Lo que acepta el selector de archivos del navegador. */
export const ACCEPT_ATTRIBUTE = [...PHOTO_TYPES, ...VIDEO_TYPES, ".heic", ".heif", ".mkv"].join(",");

export type EvidenceKind = "FOTO" | "VIDEO";

export function kindOf(mimeType: string): EvidenceKind | null {
  const type = mimeType.toLowerCase();
  if (PHOTO_TYPES.includes(type)) return "FOTO";
  if (VIDEO_TYPES.includes(type)) return "VIDEO";
  return null;
}

export function maxBytesFor(kind: EvidenceKind): number {
  return kind === "FOTO" ? MAX_PHOTO_BYTES : MAX_VIDEO_BYTES;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Mensaje concreto de por qué un archivo no sirve, o null si sirve. */
export function describeRejection(fileName: string, mimeType: string, sizeBytes: number): string | null {
  const kind = kindOf(mimeType);
  if (!kind) {
    return `"${fileName}" no es una foto ni un video que podamos guardar. Sirven JPG, PNG, WEBP, HEIC, GIF, MP4, MOV, WEBM, MKV y AVI.`;
  }
  const max = maxBytesFor(kind);
  if (sizeBytes > max) {
    return kind === "FOTO"
      ? `La foto "${fileName}" pesa ${formatBytes(sizeBytes)} y el máximo es ${formatBytes(max)}.`
      : `El video "${fileName}" pesa ${formatBytes(sizeBytes)} y el máximo es ${formatBytes(max)}. Recórtalo o graba uno más corto.`;
  }
  if (sizeBytes <= 0) return `"${fileName}" llegó vacío.`;
  return null;
}

/** Extensión a partir del tipo, para que el archivo guardado se abra bien. */
export function extensionFor(mimeType: string): string {
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
    "image/heic": "heic",
    "image/heif": "heif",
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "video/webm": "webm",
    "video/ogg": "ogv",
    "video/3gpp": "3gp",
    "video/x-matroska": "mkv",
    "video/x-msvideo": "avi",
    "video/mpeg": "mpeg",
  };
  return map[mimeType.toLowerCase()] ?? "bin";
}

/**
 * Dirección para descargar el archivo en vez de abrirlo. Supabase respeta el
 * parámetro `download` y responde con el nombre que se le indique.
 */
export function downloadUrl(url: string, kind: EvidenceKind, index: number, mimeType: string): string {
  if (!url) return url;
  const nombre = `evidencia-${index}.${extensionFor(mimeType)}`;
  const separador = url.includes("?") ? "&" : "?";
  return `${url}${separador}download=${encodeURIComponent(nombre)}`;
}
