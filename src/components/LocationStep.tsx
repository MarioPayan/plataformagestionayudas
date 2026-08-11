"use client";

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
  onClearSelection: () => void;
};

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
  onClearSelection,
}: Props) {
  const selectedPin = pins.find((pin) => pin.id === selectedPinId) ?? null;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <MapView
        className="h-[46vh] min-h-[320px] w-full lg:h-[560px]"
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
              📍 <strong className="text-brand-dark">Toca un pin existente</strong> si el lugar ya
              está reportado. Así sumamos tu necesidad a ese punto.
            </li>
            <li>
              ➕ <strong className="text-brand-dark">Toca cualquier otro lugar del mapa</strong>{" "}
              para crear un punto nuevo.
            </li>
            <li>🔍 Usa los controles de zoom o pellizca la pantalla para ubicarte con precisión.</li>
          </ul>
        </div>

        {selectedPin && (
          <div className="card border-brand-blue/40 p-4">
            <p className="text-xs font-bold tracking-wide text-brand-blue uppercase">
              Punto seleccionado
            </p>
            <p className="mt-1 text-lg font-extrabold text-brand-dark">{selectedPin.name}</p>
            {selectedPin.reference && (
              <p className="text-sm text-muted">{selectedPin.reference}</p>
            )}
            <p className="mt-1 text-xs text-muted">
              {selectedPin.lat.toFixed(5)}, {selectedPin.lng.toFixed(5)}
            </p>
            <button type="button" className="btn btn-ghost mt-3 !py-2 !text-sm" onClick={onClearSelection}>
              Cambiar de lugar
            </button>
          </div>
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
              <button type="button" className="btn btn-ghost !py-2 !text-sm" onClick={onClearSelection}>
                Quitar este punto
              </button>
            </div>
          </div>
        )}

        {!selectedPin && !draftPoint && (
          <p className="rounded-xl border border-dashed border-line bg-white/60 p-4 text-sm text-muted">
            Aún no has seleccionado el lugar. Toca el mapa para continuar.
          </p>
        )}
      </div>
    </div>
  );
}
