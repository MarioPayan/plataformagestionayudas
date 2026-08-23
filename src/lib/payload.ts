import {
  OTHER_KEY,
  buildMatchKey,
  displayItem,
  getCatalogItem,
  isValidUnit,
  unitLabel,
} from "./catalog";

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

// ---------------------------------------------------------------------------
// Tabla de estado de un punto: ¿qué se necesita?, ¿qué se ha conseguido?,
// ¿qué se ha entregado? La edita quien tiene el código de actualización.
// ---------------------------------------------------------------------------

export const MAX_TALLY_ROWS = 60;
export const MAX_NOTE = 500;
export const MAX_COMMENTS = 2000;
export const MAX_QUANTITY = 1_000_000;

export type ParsedTallyRow = {
  itemKey: string;
  customName: string | null;
  matchKey: string;
  unit: string;
  needed: number;
  obtained: number;
  delivered: number;
  note: string | null;
};

/** Un entero mayor o igual a cero, con el nombre de la columna en el error. */
function parseCount(raw: unknown, column: string, row: number): number {
  const text = String(raw ?? "").trim();
  if (text === "") {
    throw new ValidationError(`Fila ${row}: escribe un número en "${column}".`);
  }
  const value = Number(text);
  if (!Number.isInteger(value)) {
    throw new ValidationError(
      `Fila ${row}: "${column}" debe ser un número entero, sin decimales ni letras.`,
    );
  }
  if (value < 0) {
    throw new ValidationError(`Fila ${row}: "${column}" no puede ser un número negativo.`);
  }
  if (value > MAX_QUANTITY) {
    throw new ValidationError(
      `Fila ${row}: "${column}" supera el máximo permitido (${MAX_QUANTITY.toLocaleString("es-CO")}).`,
    );
  }
  return value;
}

/**
 * Valida la tabla completa de un punto. Los mensajes dicen fila y columna
 * porque quien coordina necesita saber exactamente qué corregir.
 */
export function parseTallyRows(raw: unknown): ParsedTallyRow[] {
  if (!Array.isArray(raw)) {
    throw new ValidationError("No recibimos la tabla de artículos.");
  }
  if (raw.length > MAX_TALLY_ROWS) {
    throw new ValidationError(`La tabla admite máximo ${MAX_TALLY_ROWS} artículos.`);
  }

  const rows = raw.map((entry, index) => {
    const row = index + 1;
    if (!entry || typeof entry !== "object") {
      throw new ValidationError(`Fila ${row}: los datos llegaron incompletos.`);
    }
    const data = entry as Record<string, unknown>;

    const itemKey = String(data.itemKey ?? "").trim();
    const customName = String(data.customName ?? "").trim();

    if (!itemKey) {
      throw new ValidationError(`Fila ${row}: selecciona un artículo de la lista.`);
    }
    if (itemKey !== OTHER_KEY && !getCatalogItem(itemKey)) {
      throw new ValidationError(`Fila ${row}: el artículo seleccionado no existe en el listado.`);
    }
    if (itemKey === OTHER_KEY && !customName) {
      throw new ValidationError(`Fila ${row}: escribe el nombre del artículo en el campo "Otro".`);
    }

    const unit = String(data.unit ?? "");
    if (!isValidUnit(unit)) {
      throw new ValidationError(`Fila ${row}: selecciona la unidad (Unidades o Kilogramos).`);
    }

    // Las tres cantidades son independientes a propósito: en la práctica se
    // consigue más de lo necesitado y se entrega más de lo conseguido. Quien
    // actualiza explica el porqué en la descripción.
    const needed = parseCount(data.needed, "¿Qué se necesita?", row);
    const obtained = parseCount(data.obtained, "¿Qué se ha conseguido?", row);
    const delivered = parseCount(data.delivered, "¿Qué se ha entregado?", row);

    const note = String(data.note ?? "").trim();
    if (note.length > MAX_NOTE) {
      throw new ValidationError(
        `Fila ${row}: la descripción admite máximo ${MAX_NOTE} caracteres.`,
      );
    }

    return {
      itemKey,
      customName: itemKey === OTHER_KEY ? customName : null,
      matchKey: buildMatchKey(itemKey, customName),
      unit,
      needed,
      obtained,
      delivered,
      note: note || null,
    };
  });

  // Dos filas del mismo artículo y unidad se pisarían entre sí al guardar.
  const seen = new Map<string, number>();
  rows.forEach((row, index) => {
    const key = `${row.matchKey}|${row.unit}`;
    const previous = seen.get(key);
    if (previous !== undefined) {
      const name = displayItem(row.itemKey, row.customName).label;
      throw new ValidationError(
        `"${name}" (${unitLabel(row.unit)}) está repetido en las filas ${previous} y ${index + 1}. ` +
          "Deja una sola fila por artículo y unidad.",
      );
    }
    seen.set(key, index + 1);
  });

  return rows;
}

/** Comentarios generales del punto (opcionales). */
export function parseComments(raw: unknown): string | null {
  const text = String(raw ?? "").trim();
  if (text.length > MAX_COMMENTS) {
    throw new ValidationError(
      `Los comentarios admiten máximo ${MAX_COMMENTS} caracteres; escribiste ${text.length}.`,
    );
  }
  return text || null;
}
