"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import EvidenceUploader from "@/components/EvidenceUploader";
import Modal from "@/components/Modal";
import { CATALOG, OTHER_KEY, UNITS, displayItem, unitLabel } from "@/lib/catalog";
import { MAX_COMMENTS, MAX_NOTE, MAX_TALLY_ROWS } from "@/lib/payload";
import type { EvidenceItem, ItemSummary } from "@/lib/aggregate";

type Row = {
  key: string;
  /** Las filas ya guardadas conservan su artículo; solo las nuevas lo eligen. */
  isNew: boolean;
  itemKey: string;
  customName: string;
  unit: string;
  needed: string;
  obtained: string;
  delivered: string;
  note: string;
  /** Lo que escribió quien pidió la ayuda. Se muestra, no se edita. */
  descriptions: string[];
};

function toRow(item: ItemSummary): Row {
  return {
    key: item.id,
    isNew: false,
    itemKey: item.itemKey,
    customName: item.customName ?? "",
    unit: item.unit,
    needed: String(item.needed),
    obtained: String(item.obtained),
    delivered: String(item.delivered),
    note: item.note ?? "",
    descriptions: item.descriptions,
  };
}

function emptyRow(): Row {
  return {
    key: `nueva-${Math.random().toString(36).slice(2)}`,
    isNew: true,
    itemKey: "",
    customName: "",
    unit: "UNIDADES",
    needed: "0",
    obtained: "0",
    delivered: "0",
    note: "",
    descriptions: [],
  };
}

/** Mismas reglas que el servidor, para avisar antes de enviar. */
function findError(rows: Row[]): string | null {
  const seen = new Map<string, number>();

  for (const [index, row] of rows.entries()) {
    const number = index + 1;

    if (!row.itemKey) return `Fila ${number}: selecciona un artículo de la lista.`;
    if (row.itemKey === OTHER_KEY && !row.customName.trim()) {
      return `Fila ${number}: escribe el nombre del artículo en el campo "Otro".`;
    }

    const columns: [string, string][] = [
      ["¿Qué se necesita?", row.needed],
      ["¿Qué se ha conseguido?", row.obtained],
      ["¿Qué se ha entregado?", row.delivered],
    ];
    for (const [column, value] of columns) {
      if (value.trim() === "") return `Fila ${number}: escribe un número en "${column}".`;
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 0) {
        return `Fila ${number}: "${column}" debe ser un número entero mayor o igual a cero.`;
      }
    }

    if (row.note.length > MAX_NOTE) {
      return `Fila ${number}: la descripción admite máximo ${MAX_NOTE} caracteres.`;
    }

    const matchKey =
      row.itemKey === OTHER_KEY ? `otro:${row.customName.trim().toLowerCase()}` : row.itemKey;
    const id = `${matchKey}|${row.unit}`;
    const previous = seen.get(id);
    if (previous !== undefined) {
      const name = displayItem(row.itemKey, row.customName).label;
      return (
        `"${name}" (${unitLabel(row.unit)}) está repetido en las filas ${previous} y ${number}. ` +
        "Deja una sola fila por artículo y unidad."
      );
    }
    seen.set(id, number);
  }

  return null;
}

const GRID =
  "sm:grid-cols-[minmax(0,1.25fr)_minmax(0,96px)_minmax(0,96px)_minmax(0,96px)_minmax(0,1.15fr)_auto]";

type Props = {
  locationId: string;
  locationName: string;
  items: ItemSummary[];
  initialComments: string | null;
  evidence: EvidenceItem[];
  storageReady: boolean;
  code: string;
  onCancel: () => void;
};

export default function UpdateAidTable({
  locationId,
  locationName,
  items,
  initialComments,
  evidence,
  storageReady,
  code,
  onCancel,
}: Props) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(items.map(toRow));
  const [comments, setComments] = useState(initialComments ?? "");
  const [confirmDelete, setConfirmDelete] = useState<Row | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: string, patch: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const addRow = () => {
    if (rows.length >= MAX_TALLY_ROWS) return;
    setRows((current) => [...current, emptyRow()]);
  };

  const save = async () => {
    const localError = findError(rows);
    if (localError) {
      setError(localError);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/locations/${locationId}/items`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          comments: comments.trim(),
          rows: rows.map((row) => ({
            itemKey: row.itemKey,
            customName: row.itemKey === OTHER_KEY ? row.customName.trim() : null,
            unit: row.unit,
            needed: row.needed,
            obtained: row.obtained,
            delivered: row.delivered,
            note: row.note.trim(),
          })),
        }),
      });

      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "No pudimos guardar los cambios.");

      router.push("/");
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Ocurrió un error inesperado.");
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4">
      <header>
        <p className="text-xs font-bold tracking-wide text-brand-blue uppercase">
          Actualizando las ayudas de
        </p>
        <h2 className="text-xl font-extrabold text-brand-dark sm:text-2xl">{locationName}</h2>
        <p className="mt-1 text-sm text-muted">
          Corrige las cantidades, agrega los artículos que falten y elimina los que ya no
          apliquen. Lo que dejes aquí es lo que verá todo el mundo en el mapa.
        </p>
      </header>

      {/* Encabezados (solo escritorio) */}
      <div className={`hidden items-end gap-3 px-3 sm:grid ${GRID}`}>
        <span className="text-sm font-bold text-brand-dark">Artículo</span>
        <ColumnHeader color="#D9443E" label="¿Qué se necesita?" />
        <ColumnHeader color="#F2C037" label="¿Qué se ha conseguido?" />
        <ColumnHeader color="#3A7D48" label="¿Qué se ha entregado?" />
        <span className="text-sm leading-tight font-bold text-brand-dark">
          Descripción de lo conseguido/entregado
        </span>
        <span className="sr-only">Acciones</span>
      </div>

      {rows.length === 0 && (
        <p className="rounded-xl border border-dashed border-line bg-white/70 p-4 text-sm text-muted">
          Este punto no tiene artículos. Usa “+ Añadir artículo” para empezar.
        </p>
      )}

      <div className="space-y-3">
        {rows.map((row, index) => {
          const info = displayItem(row.itemKey, row.customName);
          return (
            <div key={row.key} className={`card grid gap-3 p-3 sm:items-start ${GRID}`}>
              {/* Artículo */}
              <div>
                <label className="field-label sm:hidden" htmlFor={`art-${row.key}`}>
                  Artículo
                </label>
                {row.isNew ? (
                  <div className="space-y-2">
                    <select
                      id={`art-${row.key}`}
                      className="field"
                      value={row.itemKey}
                      onChange={(event) =>
                        update(row.key, {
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
                      <input
                        className="field"
                        type="text"
                        maxLength={120}
                        placeholder="Escribe el artículo"
                        aria-label="Nombre del artículo"
                        value={row.customName}
                        onChange={(event) => update(row.key, { customName: event.target.value })}
                      />
                    )}

                    <select
                      className="field"
                      aria-label="Unidad"
                      value={row.unit}
                      onChange={(event) => update(row.key, { unit: event.target.value })}
                    >
                      {UNITS.map((unit) => (
                        <option key={unit.key} value={unit.key}>
                          {unit.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 sm:pt-2">
                    <span aria-hidden className="text-xl">
                      {info.icon}
                    </span>
                    <span>
                      <span className="block font-semibold text-brand-dark">{info.label}</span>
                      <span className="block text-xs text-muted">{unitLabel(row.unit)}</span>
                      {row.descriptions.length > 0 && (
                        <span className="mt-1 block text-xs text-muted italic">
                          “{row.descriptions[0]}”
                        </span>
                      )}
                    </span>
                  </div>
                )}
              </div>

              <NumberCell
                id={`nec-${row.key}`}
                label="¿Qué se necesita?"
                value={row.needed}
                onChange={(value) => update(row.key, { needed: value })}
              />
              <NumberCell
                id={`con-${row.key}`}
                label="¿Qué se ha conseguido?"
                value={row.obtained}
                onChange={(value) => update(row.key, { obtained: value })}
              />
              <NumberCell
                id={`ent-${row.key}`}
                label="¿Qué se ha entregado?"
                value={row.delivered}
                onChange={(value) => update(row.key, { delivered: value })}
              />

              {/* Descripción */}
              <div>
                <label className="field-label sm:hidden" htmlFor={`nota-${row.key}`}>
                  Descripción de lo conseguido/entregado
                </label>
                <textarea
                  id={`nota-${row.key}`}
                  className="field min-h-[44px] resize-y"
                  rows={2}
                  maxLength={MAX_NOTE}
                  placeholder="Ej. 20 cajas donadas por la parroquia"
                  value={row.note}
                  onChange={(event) => update(row.key, { note: event.target.value })}
                />
              </div>

              {/* Eliminar */}
              <div className="flex sm:pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(row)}
                  aria-label={`Eliminar la fila ${index + 1}: ${info.label}`}
                  title="Eliminar esta fila"
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-line text-brand-red hover:border-brand-red hover:bg-brand-red/8 sm:w-11"
                >
                  <span aria-hidden className="text-lg">
                    🗑️
                  </span>
                  <span className="text-sm font-semibold sm:hidden">Eliminar</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={addRow}
          disabled={rows.length >= MAX_TALLY_ROWS}
        >
          + Añadir artículo
        </button>
        <span className="text-xs text-muted">
          {rows.length} de {MAX_TALLY_ROWS} artículos
        </span>
      </div>

      <div className="card p-4">
        <label className="field-label" htmlFor="comentarios-entrega">
          Comentarios
        </label>
        <p className="mb-2 text-xs text-muted">
          Lo que aplica a toda la entrega en este lugar: cómo llegó la ayuda, quién la recibió,
          qué quedó pendiente. Las notas de cada artículo van en su propia fila.
        </p>
        <textarea
          id="comentarios-entrega"
          className="field min-h-[96px] resize-y"
          rows={4}
          maxLength={MAX_COMMENTS}
          placeholder="Ej. La entrega se hizo el 20 de agosto con apoyo de la Defensa Civil. Falta llegar a las tres familias de la parte alta."
          value={comments}
          onChange={(event) => setComments(event.target.value)}
        />
        <p className="mt-1 text-right text-[11px] text-muted">
          {comments.length}/{MAX_COMMENTS}
        </p>
      </div>

      <EvidenceUploader
        locationId={locationId}
        code={code}
        initialEvidence={evidence}
        storageReady={storageReady}
      />

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-brand-red/40 bg-brand-red/8 px-4 py-3 text-sm font-semibold text-brand-red"
        >
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:justify-between">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
          ← Salir sin guardar
        </button>
        <button type="button" className="btn btn-green" onClick={save} disabled={saving}>
          {saving ? "Guardando…" : "Guardar cambios"}
        </button>
      </div>

      {confirmDelete && (
        <Modal title="¿Eliminar este artículo?" onClose={() => setConfirmDelete(null)}>
          <p className="text-sm text-muted">
            Vas a quitar{" "}
            <strong className="text-brand-dark">
              {displayItem(confirmDelete.itemKey, confirmDelete.customName).label}
            </strong>{" "}
            de la lista de este lugar. Dejará de verse en el mapa junto con sus cantidades.
          </p>
          <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-red"
              onClick={() => {
                setRows((current) => current.filter((row) => row.key !== confirmDelete.key));
                setConfirmDelete(null);
                setError(null);
              }}
            >
              Sí, eliminar
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}

function ColumnHeader({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex flex-col items-center gap-1 text-center">
      <span aria-hidden className="h-1.5 w-8 rounded-full" style={{ background: color }} />
      <span className="text-xs leading-tight font-bold text-brand-dark">{label}</span>
    </span>
  );
}

function NumberCell({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="field-label sm:hidden" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="field text-center sm:px-1"
        type="number"
        inputMode="numeric"
        min={0}
        step={1}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/[^\d]/g, ""))}
      />
    </div>
  );
}
