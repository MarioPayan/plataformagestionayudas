import "server-only";

/**
 * Código que habilita la actualización de las ayudas conseguidas y entregadas.
 *
 * Se comprueba siempre en el servidor para que no viaje dentro del JavaScript
 * que descarga el navegador. Se puede cambiar sin tocar el código poniendo
 * UPDATE_CODE en las variables de entorno.
 */
const DEFAULT_CODE = "floreceremos";

export function isValidUpdateCode(candidate: unknown): boolean {
  const expected = (process.env.UPDATE_CODE || DEFAULT_CODE).trim().toLowerCase();
  const given = String(candidate ?? "").trim().toLowerCase();
  return given.length > 0 && given === expected;
}
