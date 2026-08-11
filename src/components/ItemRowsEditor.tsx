"use client";

import { CATALOG, OTHER_KEY, UNITS } from "@/lib/catalog";
import { MAX_DESCRIPTION, MAX_ROWS } from "@/lib/payload";

export type ItemRow = {
  id: string;
  itemKey: string;
  customName: string;
  quantity: string;
  unit: string;
  description: string;
};

export function emptyRow(): ItemRow {
  return {
    id: Math.random().toString(36).slice(2),
    itemKey: "",
    customName: "",
    quantity: "",
    unit: "UNIDADES",
    description: "",
  };
}

export function isRowComplete(row: ItemRow): boolean {
  const hasItem = row.itemKey === OTHER_KEY ? row.customName.trim().length > 0 : row.itemKey !== "";
  const quantity = Number(row.quantity);
  const hasQuantity =
    row.quantity.trim() !== "" && Number.isInteger(quantity) && quantity > 0;
  return hasItem && hasQuantity && row.unit !== "";
}

export function areRowsComplete(rows: ItemRow[]): boolean {
  return rows.length > 0 && rows.every(isRowComplete);
}

export function rowsToPayload(rows: ItemRow[], withDescription: boolean) {
  return rows.map((row) => ({
    itemKey: row.itemKey,
    customName: row.itemKey === OTHER_KEY ? row.customName.trim() : null,
    quantity: Number(row.quantity),
    unit: row.unit,
    description: withDescription ? row.description.trim() : undefined,
  }));
}

type Props = {
  rows: ItemRow[];
  onChange: (rows: ItemRow[]) => void;
  /** true: tabla de solicitud (con descripción) · false: tabla de aporte */
  withDescription: boolean;
  addLabel: string;
  itemColumnLabel: string;
  quantityColumnLabel: string;
};

export default function ItemRowsEditor({
  rows,
  onChange,
  withDescription,
  addLabel,
  itemColumnLabel,
  quantityColumnLabel,
}: Props) {
  const update = (id: string, patch: Partial<ItemRow>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const remove = (id: string) => onChange(rows.filter((row) => row.id !== id));

  const add = () => {
    if (rows.length >= MAX_ROWS) return;
    onChange([...rows, emptyRow()]);
  };

  const gridClass = withDescription
    ? "sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.3fr)_auto]"
    : "sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]";

  return (
    <div className="space-y-3">
      {/* Encabezados (solo escritorio) */}
      <div className={`hidden gap-3 px-3 sm:grid ${gridClass}`}>
        <span className="text-sm font-bold text-brand-dark">{itemColumnLabel}</span>
        <span className="text-sm font-bold text-brand-dark">{quantityColumnLabel}</span>
        {withDescription && (
          <span className="text-sm font-bold text-brand-dark">
            Descripción <span className="font-normal text-muted">(opcional)</span>
          </span>
        )}
        <span className="sr-only">Acciones</span>
      </div>

      {rows.map((row, index) => (
        <div key={row.id} className={`card grid gap-3 p-3 sm:items-start ${gridClass}`}>
          {/* ¿Qué artículos? */}
          <div>
            <label className="field-label sm:hidden" htmlFor={`item-${row.id}`}>
              {itemColumnLabel}
            </label>
            <select
              id={`item-${row.id}`}
              className="field"
              value={row.itemKey}
              onChange={(event) =>
                update(row.id, {
                  itemKey: event.target.value,
                  customName: event.target.value === OTHER_KEY ? row.customName : "",
                })
              }
            >
              <option value="">Selecciona un artículo…</option>
              {CATALOG.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.icon} {item.label}
                </option>
              ))}
              <option value={OTHER_KEY}>➕ Otro (escribir)</option>
            </select>

            {row.itemKey === OTHER_KEY && (
              <div className="mt-2 space-y-1.5">
                <label className="field-label" htmlFor={`otro-${row.id}`}>
                  Otro:
                </label>
                <input
                  id={`otro-${row.id}`}
                  className="field"
                  type="text"
                  maxLength={120}
                  placeholder="Escribe el artículo que necesitas"
                  value={row.customName}
                  onChange={(event) => update(row.id, { customName: event.target.value })}
                />
                <p className="rounded-lg bg-brand-yellow/20 px-2.5 py-2 text-xs text-brand-dark">
                  💡 Podremos gestionar mejor las ayudas si seleccionas el artículo directamente
                  del listado. Usa este campo solo si no aparece allí.
                </p>
              </div>
            )}
          </div>

          {/* ¿Cuánto? */}
          <div>
            <label className="field-label sm:hidden" htmlFor={`cantidad-${row.id}`}>
              {quantityColumnLabel}
            </label>
            <div className="flex gap-2">
              <input
                id={`cantidad-${row.id}`}
                className="field"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                placeholder="0"
                value={row.quantity}
                onChange={(event) =>
                  update(row.id, { quantity: event.target.value.replace(/[^\d]/g, "") })
                }
              />
              <select
                aria-label="Unidad"
                className="field"
                value={row.unit}
                onChange={(event) => update(row.id, { unit: event.target.value })}
              >
                {UNITS.map((unit) => (
                  <option key={unit.key} value={unit.key}>
                    {unit.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Descripción */}
          {withDescription && (
            <div>
              <label className="field-label sm:hidden" htmlFor={`desc-${row.id}`}>
                Descripción (opcional)
              </label>
              <textarea
                id={`desc-${row.id}`}
                className="field min-h-[44px] resize-y"
                rows={2}
                maxLength={MAX_DESCRIPTION}
                placeholder="Detalles útiles: tallas, edades, urgencia…"
                value={row.description}
                onChange={(event) => update(row.id, { description: event.target.value })}
              />
              <p className="mt-1 text-right text-[11px] text-muted">
                {row.description.length}/{MAX_DESCRIPTION}
              </p>
            </div>
          )}

          {/* Eliminar fila (solo si hay más de una) */}
          <div className="flex sm:pt-1">
            {rows.length > 1 && (
              <button
                type="button"
                onClick={() => remove(row.id)}
                aria-label={`Eliminar fila ${index + 1}`}
                title="Eliminar fila"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-line text-brand-red hover:border-brand-red hover:bg-brand-red/8 sm:w-11"
              >
                <span aria-hidden className="text-lg">
                  🗑️
                </span>
                <span className="text-sm font-semibold sm:hidden">Eliminar</span>
              </button>
            )}
          </div>
        </div>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-ghost" onClick={add} disabled={rows.length >= MAX_ROWS}>
          + {addLabel}
        </button>
        <span className="text-xs text-muted">
          {rows.length} de {MAX_ROWS} filas
          {rows.length >= MAX_ROWS && " · llegaste al máximo por solicitud"}
        </span>
      </div>
    </div>
  );
}
