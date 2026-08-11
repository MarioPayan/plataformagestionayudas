import { OTHER_KEY, buildMatchKey, getCatalogItem, isValidUnit } from "./catalog";

export const MAX_ROWS = 10;
export const MAX_DESCRIPTION = 2000;

export type ParsedItem = {
  itemKey: string;
  customName: string | null;
  matchKey: string;
  quantity: number;
  unit: string;
  /** Solo se incluye en las solicitudes; los aportes no llevan descripción. */
  description?: string | null;
};

export class ValidationError extends Error {}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object") throw new ValidationError("Datos inválidos.");
  return value as Record<string, unknown>;
}

/** Valida las filas de la tabla de artículos (solicitud o aporte). */
export function parseItems(raw: unknown, { withDescription }: { withDescription: boolean }): ParsedItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new ValidationError("Debes agregar al menos un artículo.");
  }
  if (raw.length > MAX_ROWS) {
    throw new ValidationError(`Máximo ${MAX_ROWS} artículos por solicitud.`);
  }

  return raw.map((entry) => {
    const row = asRecord(entry);
    const itemKey = String(row.itemKey ?? "").trim();
    const customName = String(row.customName ?? "").trim();

    if (!itemKey) throw new ValidationError("Selecciona un artículo o escribe uno en 'Otro'.");
    if (itemKey !== OTHER_KEY && !getCatalogItem(itemKey)) {
      throw new ValidationError("El artículo seleccionado no existe en el listado.");
    }
    if (itemKey === OTHER_KEY && !customName) {
      throw new ValidationError("Escribe el nombre del artículo en el campo 'Otro'.");
    }

    const quantity = Number(row.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new ValidationError("La cantidad debe ser un número entero mayor a cero.");
    }

    const unit = String(row.unit ?? "");
    if (!isValidUnit(unit)) throw new ValidationError("Selecciona una unidad válida.");

    const parsed: ParsedItem = {
      itemKey,
      customName: itemKey === OTHER_KEY ? customName : null,
      matchKey: buildMatchKey(itemKey, customName),
      quantity,
      unit,
    };

    if (withDescription) {
      const text = String(row.description ?? "").trim();
      if (text.length > MAX_DESCRIPTION) {
        throw new ValidationError(`La descripción admite máximo ${MAX_DESCRIPTION} caracteres.`);
      }
      parsed.description = text || null;
    }

    return parsed;
  });
}

export function parseAmountCop(raw: unknown): number {
  const amount = Number(raw);
  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount <= 0) {
    throw new ValidationError("Ingresa un valor en pesos colombianos mayor a cero.");
  }
  if (amount > 100_000_000_000) {
    throw new ValidationError("El valor ingresado es demasiado alto.");
  }
  return amount;
}

export function requireText(raw: unknown, label: string, max = 500): string {
  const text = String(raw ?? "").trim();
  if (!text) throw new ValidationError(`El campo "${label}" es obligatorio.`);
  if (text.length > max) throw new ValidationError(`El campo "${label}" es demasiado largo.`);
  return text;
}

export function requireEmail(raw: unknown): string {
  const email = requireText(raw, "Correo de contacto", 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError("Ingresa un correo electrónico válido.");
  }
  return email;
}

export function requirePhone(country: unknown, number: unknown): { country: string; number: string } {
  const countryCode = String(country ?? "").trim();
  if (!/^\+\d{1,4}$/.test(countryCode)) {
    throw new ValidationError("Selecciona un indicativo de país válido.");
  }
  const digits = String(number ?? "").trim();
  if (!/^\d{6,15}$/.test(digits)) {
    throw new ValidationError("El número de celular debe tener solo números (entre 6 y 15 dígitos).");
  }
  return { country: countryCode, number: digits };
}

export function parseCoordinates(lat: unknown, lng: unknown): { lat: number; lng: number } {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new ValidationError("La latitud del punto no es válida.");
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new ValidationError("La longitud del punto no es válida.");
  }
  return { lat: latitude, lng: longitude };
}
