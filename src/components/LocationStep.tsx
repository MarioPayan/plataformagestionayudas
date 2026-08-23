"use client";

import { useState } from "react";
import MapView from "@/components/map/MapView";
import type { LocationPin } from "@/lib/aggregate";
import type { LatLng } from "@/components/map/types";

type Props = {
  pins: LocationPin[];
  selectedPinId: string | null;
  onSelectPin: (pin: LocationPin) => void;
  draftPoint: LatLng | null;
  onPickPoint: (point: LatLng) => void;
  draftName: string;
  onDraftNameChange: (value: string) => void;
  draftReference: string;
  onDraftReferenceChange: (value: string) => void;
  draftContact: string;
  onDraftContactChange: (value: string) => void;
  onClearSelection: () => void;
  /** Se llama al guardar cambios sobre un punto ya existente. */
  onLocationUpdated: (pin: LocationPin) => void;
};

const CONTACT_PLACEHOLDER = "Ej. María Ruiz · 3001234567";
const CONTACT_HELP =
  "Nombre y número de quien recibe las ayudas en el lugar, para que quienes aportan puedan coordinar la entrega.";

/** Paso 1 del flujo "Necesito ayuda": elegir un pin existente o crear uno nuevo. */
export default function LocationStep({
  pins,
  selectedPinId,
  onSelectPin,
  draftPoint,
  onPickPoint,
  draftName,
  onDraftNameChange,
  draftReference,
  onDraftReferenceChange,
  draftContact,
  onDraftContactChange,
  onClearSelection,
  onLocationUpdated,
}: Props) {
  const selectedPin = pins.find((pin) => pin.id === selectedPinId) ?? null;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <MapView
        className="h-[52vh] min-h-[380px] w-full lg:h-[620px]"
        pins={pins}
        selectedPinId={selectedPinId}
        onSelectPin={onSelectPin}
        draftPoint={draftPoint}
        onPickPoint={onPickPoint}
      />

      <div className="space-y-4">
        <div className="card p-4">
          <h3 className="font-bold text-brand-dark">Cómo seleccionar el lugar</h3>
          <ul className="mt-2 space-y-1.5 text-sm text-muted">
            <li>
              🔍 <strong className="text-brand-dark">Busca el lugar por su nombre</strong> si sabes
              cómo se llama pero no dónde queda: el mapa te lleva hasta allá.
            </li>
            <li>
              📍 <strong className="text-brand-dark">Toca un pin existente</strong> si el lugar ya
              está reportado. Así sumamos tu necesidad a ese punto.
            </li>
            <li>
              ➕ <strong className="text-brand-dark">Toca cualquier otro lugar del mapa</strong>{" "}
              para crear un punto nuevo.
            </li>
          </ul>
        </div>

        {selectedPin && (
          <ExistingPinCard
            key={selectedPin.id}
            pin={selectedPin}
            onClearSelection={onClearSelection}
            onLocationUpdated={onLocationUpdated}
          />
        )}

        {draftPoint && (
          <div className="card border-brand-blue/40 p-4">
            <p className="text-xs font-bold tracking-wide text-brand-blue uppercase">
              Nueva ubicación
            </p>
            <p className="mt-1 text-xs text-muted">
              {draftPoint.lat.toFixed(5)}, {draftPoint.lng.toFixed(5)}
            </p>

            <div className="mt-3 space-y-3">
              <div>
                <label className="field-label" htmlFor="nombre-lugar">
                  Nombre del lugar <span className="font-normal text-muted">(opcional)</span>
                </label>
                <input
                  id="nombre-lugar"
                  className="field"
                  type="text"
                  maxLength={160}
                  placeholder="Ej. Vereda El Progreso, Escuela San José"
                  value={draftName}
                  onChange={(event) => onDraftNameChange(event.target.value)}
                />
              </div>

              <div>
                <label className="field-label" htmlFor="referencia-lugar">
                  Punto de referencia <span className="font-normal text-muted">(opcional)</span>
                </label>
                <input
                  id="referencia-lugar"
                  className="field"
                  type="text"
                  maxLength={500}
                  placeholder="Ej. Al lado de la cancha, entrada por la vía principal"
                  value={draftReference}
                  onChange={(event) => onDraftReferenceChange(event.target.value)}
                />
              </div>

              <div>
                <label className="field-label" htmlFor="contacto-lugar">
                  Información de contacto{" "}
                  <span className="font-normal text-muted">(opcional)</span>
                </label>
                <input
                  id="contacto-lugar"
                  className="field"
                  type="text"
                  maxLength={300}
                  placeholder={CONTACT_PLACEHOLDER}
                  value={draftContact}
                  onChange={(event) => onDraftContactChange(event.target.value)}
                />
                <p className="mt-1 text-xs text-muted">{CONTACT_HELP}</p>
              </div>

              <button type="button" className="btn btn-ghost !py-2 !text-sm" onClick={onClearSelection}>
                Quitar este punto
              </button>
            </div>
          </div>
        )}

        {!selectedPin && !draftPoint && (
          <p className="rounded-xl border border-dashed border-line bg-white/60 p-4 text-sm text-muted">
            Aún no has seleccionado el lugar. Busca por nombre o toca el mapa para continuar.
          </p>
        )}
      </div>
    </div>
  );
}

/** Punto ya guardado: se puede usar tal cual o corregir su información. */
function ExistingPinCard({
  pin,
  onClearSelection,
  onLocationUpdated,
}: {
  pin: LocationPin;
  onClearSelection: () => void;
  onLocationUpdated: (pin: LocationPin) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(pin.name);
  const [reference, setReference] = useState(pin.reference ?? "");
  const [contactInfo, setContactInfo] = useState(pin.contactInfo ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const dirty =
    name.trim() !== pin.name ||
    reference.trim() !== (pin.reference ?? "") ||
    contactInfo.trim() !== (pin.contactInfo ?? "");

  const canSave = name.trim().length > 0 && dirty && !saving;

  const cancel = () => {
    setName(pin.name);
    setReference(pin.reference ?? "");
    setContactInfo(pin.contactInfo ?? "");
    setError(null);
    setEditing(false);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/locations/${pin.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          reference: reference.trim(),
          contactInfo: contactInfo.trim(),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "No pudimos guardar los cambios.");

      onLocationUpdated({
        ...pin,
        name: name.trim(),
        reference: reference.trim() || null,
        contactInfo: contactInfo.trim() || null,
      });
      setSavedAt(Date.now());
      setEditing(false);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Ocurrió un error.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card border-brand-blue/40 p-4">
      <p className="text-xs font-bold tracking-wide text-brand-blue uppercase">Punto seleccionado</p>

      {!editing ? (
        <>
          <p className="mt-1 text-lg font-extrabold text-brand-dark">{pin.name}</p>
          {pin.reference && <p className="text-sm text-muted">{pin.reference}</p>}
          {pin.contactInfo && (
            <p className="mt-1 text-sm text-muted">
              <span className="font-semibold text-brand-dark">Contacto:</span> {pin.contactInfo}
            </p>
          )}
          <p className="mt-1 text-xs text-muted">
            {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}
          </p>

          {savedAt && (
            <p className="mt-2 rounded-lg bg-brand-green/12 px-2.5 py-1.5 text-xs font-semibold text-brand-green">
              ✅ Cambios guardados.
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-ghost !py-2 !text-sm"
              onClick={() => setEditing(true)}
            >
              ✏️ Editar este punto
            </button>
            <button type="button" className="btn btn-ghost !py-2 !text-sm" onClick={onClearSelection}>
              Cambiar de lugar
            </button>
          </div>
        </>
      ) : (
        <div className="mt-2 space-y-3">
          <p className="text-xs text-muted">
            Corrige los datos del lugar. Las solicitudes y los aportes ya registrados en este punto
            no se modifican.
          </p>

          <div>
            <label className="field-label" htmlFor={`editar-nombre-${pin.id}`}>
              Nombre del lugar
            </label>
            <input
              id={`editar-nombre-${pin.id}`}
              className="field"
              type="text"
              maxLength={160}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div>
            <label className="field-label" htmlFor={`editar-referencia-${pin.id}`}>
              Punto de referencia <span className="font-normal text-muted">(opcional)</span>
            </label>
            <input
              id={`editar-referencia-${pin.id}`}
              className="field"
              type="text"
              maxLength={500}
              value={reference}
              onChange={(event) => setReference(event.target.value)}
            />
          </div>

          <div>
            <label className="field-label" htmlFor={`editar-contacto-${pin.id}`}>
              Información de contacto <span className="font-normal text-muted">(opcional)</span>
            </label>
            <input
              id={`editar-contacto-${pin.id}`}
              className="field"
              type="text"
              maxLength={300}
              placeholder={CONTACT_PLACEHOLDER}
              value={contactInfo}
              onChange={(event) => setContactInfo(event.target.value)}
            />
            <p className="mt-1 text-xs text-muted">{CONTACT_HELP}</p>
          </div>

          {error && <p className="text-sm text-brand-red">{error}</p>}

          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-blue !py-2 !text-sm" disabled={!canSave} onClick={save}>
              {saving ? "Guardando…" : "Guardar cambios"}
            </button>
            <button type="button" className="btn btn-ghost !py-2 !text-sm" onClick={cancel} disabled={saving}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
