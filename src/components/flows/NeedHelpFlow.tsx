"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import LocationStep from "@/components/LocationStep";
import ItemRowsEditor, {
  areRowsComplete,
  emptyRow,
  rowsToPayload,
  type ItemRow,
} from "@/components/ItemRowsEditor";
import ShareBox from "@/components/ShareBox";
import Stepper from "@/components/Stepper";
import type { LatLng } from "@/components/map/types";
import type { LocationPin } from "@/lib/aggregate";
import { COUNTRIES, DEFAULT_COUNTRY } from "@/lib/countries";

type Step = 0 | 1 | 2;
type HelpType = "ARTICULOS" | "DINERO" | null;

export default function NeedHelpFlow({ pins: initialPins }: { pins: LocationPin[] }) {
  const [step, setStep] = useState<Step>(0);

  // Paso 1 · ¿Dónde?
  const [pins, setPins] = useState(initialPins);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [draftPoint, setDraftPoint] = useState<LatLng | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftReference, setDraftReference] = useState("");
  const [draftContact, setDraftContact] = useState("");

  // Paso 2 · ¿Qué?
  const [type, setType] = useState<HelpType>(null);
  const [rows, setRows] = useState<ItemRow[]>([emptyRow()]);
  const [amount, setAmount] = useState("");
  const [bankInfo, setBankInfo] = useState("");
  const [contactName, setContactName] = useState("");
  const [phoneCountry, setPhoneCountry] = useState(DEFAULT_COUNTRY.code);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [contactEmail, setContactEmail] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locationChosen = Boolean(selectedPinId || draftPoint);

  const moneyReady = useMemo(() => {
    const value = Number(amount);
    return (
      Number.isInteger(value) &&
      value > 0 &&
      bankInfo.trim().length > 0 &&
      contactName.trim().length > 0 &&
      /^\d{6,15}$/.test(phoneNumber) &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())
    );
  }, [amount, bankInfo, contactName, phoneNumber, contactEmail]);

  const canSubmit =
    type === "ARTICULOS" ? areRowsComplete(rows) : type === "DINERO" ? moneyReady : false;

  const selectPin = (pin: LocationPin) => {
    setSelectedPinId(pin.id);
    setDraftPoint(null);
  };

  const pickPoint = (point: LatLng) => {
    setDraftPoint(point);
    setSelectedPinId(null);
  };

  const clearSelection = () => {
    setSelectedPinId(null);
    setDraftPoint(null);
    setDraftName("");
    setDraftReference("");
    setDraftContact("");
  };

  /** Refleja en el mapa los datos corregidos de un punto ya existente. */
  const applyLocationUpdate = (updated: LocationPin) => {
    setPins((current) => current.map((pin) => (pin.id === updated.id ? updated : pin)));
  };

  const submit = async () => {
    setSaving(true);
    setError(null);

    const payload: Record<string, unknown> = { type };

    if (selectedPinId) {
      payload.locationId = selectedPinId;
    } else if (draftPoint) {
      payload.newLocation = {
        lat: draftPoint.lat,
        lng: draftPoint.lng,
        name:
          draftName.trim() ||
          `Punto ${draftPoint.lat.toFixed(4)}, ${draftPoint.lng.toFixed(4)}`,
        reference: draftReference.trim(),
        contactInfo: draftContact.trim(),
      };
    }

    if (type === "ARTICULOS") {
      payload.items = rowsToPayload(rows, true);
    } else {
      payload.amountCop = Number(amount);
      payload.bankInfo = bankInfo.trim();
      payload.contactName = contactName.trim();
      payload.phoneCountry = phoneCountry;
      payload.phoneNumber = phoneNumber;
      payload.contactEmail = contactEmail.trim();
    }

    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "No pudimos guardar la solicitud.");
      setStep(2);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Ocurrió un error.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <header className="mb-6">
        <Link href="/" className="text-sm font-semibold text-brand-blue hover:underline">
          ← Volver al inicio
        </Link>
        <h1 className="mt-2 text-2xl font-extrabold text-brand-red sm:text-3xl">Necesito ayuda</h1>
        <div className="mt-3">
          <Stepper steps={["¿Dónde?", "¿Qué?", "Listo"]} current={step} accent="red" />
        </div>
      </header>

      {step === 0 && (
        <section>
          <h2 className="text-xl font-extrabold text-brand-dark">
            ¿Dónde? <span className="text-base font-normal text-muted">— En qué lugar necesitas ayuda</span>
          </h2>
          <p className="mt-1 mb-4 text-sm text-muted">
            Selecciona el punto específico en el mapa.
          </p>

          <LocationStep
            pins={pins}
            selectedPinId={selectedPinId}
            onSelectPin={selectPin}
            draftPoint={draftPoint}
            onPickPoint={pickPoint}
            draftName={draftName}
            onDraftNameChange={setDraftName}
            draftReference={draftReference}
            onDraftReferenceChange={setDraftReference}
            draftContact={draftContact}
            onDraftContactChange={setDraftContact}
            onClearSelection={clearSelection}
            onLocationUpdated={applyLocationUpdate}
          />

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              className="btn btn-primary w-full sm:w-auto"
              disabled={!locationChosen}
              onClick={() => setStep(1)}
            >
              Continuar
            </button>
          </div>
        </section>
      )}

      {step === 1 && (
        <section>
          <h2 className="text-xl font-extrabold text-brand-dark">
            ¿Qué? <span className="text-base font-normal text-muted">— Indica qué tipo de ayuda requieres</span>
          </h2>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <TypeCard
              icon="📦"
              title="Artículos"
              description="Alimentos, agua, elementos de aseo, herramientas y más."
              active={type === "ARTICULOS"}
              onClick={() => setType("ARTICULOS")}
            />
            <TypeCard
              icon="💵"
              title="Dinero"
              description="Un monto en pesos colombianos con los datos de la cuenta."
              active={type === "DINERO"}
              onClick={() => setType("DINERO")}
            />
          </div>

          {type === "ARTICULOS" && (
            <div className="mt-6">
              <ItemRowsEditor
                rows={rows}
                onChange={setRows}
                withDescription
                addLabel="Añadir otro artículo"
                itemColumnLabel="¿Qué artículos?"
                quantityColumnLabel="¿Cuánto?"
              />
            </div>
          )}

          {type === "DINERO" && (
            <div className="mt-6 space-y-4">
              <div className="card p-4">
                <label className="field-label" htmlFor="monto">
                  ¿Cuánto dinero necesitas? (COP)
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-brand-dark">$</span>
                  <input
                    id="monto"
                    className="field"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    placeholder="Ej. 1500000"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, ""))}
                  />
                  <span className="font-semibold text-muted">COP</span>
                </div>
              </div>

              {Number(amount) > 0 && (
                <div className="card p-4">
                  <label className="field-label" htmlFor="banco">
                    Información de la cuenta bancaria para la transferencia
                  </label>
                  <textarea
                    id="banco"
                    className="field min-h-[110px] resize-y"
                    maxLength={2000}
                    placeholder="Banco, tipo de cuenta, número de cuenta, titular y cédula. También puedes incluir Nequi o Daviplata."
                    value={bankInfo}
                    onChange={(event) => setBankInfo(event.target.value)}
                  />
                </div>
              )}

              {Number(amount) > 0 && bankInfo.trim().length > 0 && (
                <div className="card space-y-4 p-4">
                  <h3 className="font-bold text-brand-dark">Datos de la persona de contacto</h3>

                  <div>
                    <label className="field-label" htmlFor="nombre">
                      Nombre y apellido
                    </label>
                    <input
                      id="nombre"
                      className="field"
                      type="text"
                      maxLength={160}
                      value={contactName}
                      onChange={(event) => setContactName(event.target.value)}
                    />
                  </div>

                  <div>
                    <label className="field-label" htmlFor="celular">
                      Número de celular
                    </label>
                    <div className="flex gap-2">
                      <select
                        aria-label="Indicativo de país"
                        className="field max-w-[46%] sm:max-w-[220px]"
                        value={phoneCountry}
                        onChange={(event) => setPhoneCountry(event.target.value)}
                      >
                        {COUNTRIES.map((country) => (
                          <option key={`${country.code}-${country.name}`} value={country.code}>
                            {country.flag} {country.code} · {country.name}
                          </option>
                        ))}
                      </select>
                      <input
                        id="celular"
                        className="field"
                        type="tel"
                        inputMode="numeric"
                        placeholder="3001234567"
                        value={phoneNumber}
                        onChange={(event) =>
                          setPhoneNumber(event.target.value.replace(/[^\d]/g, "").slice(0, 15))
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <label className="field-label" htmlFor="correo">
                      Correo de contacto
                    </label>
                    <input
                      id="correo"
                      className="field"
                      type="email"
                      value={contactEmail}
                      onChange={(event) => setContactEmail(event.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <p className="mt-4 rounded-lg border border-brand-red/40 bg-brand-red/8 px-3 py-2 text-sm text-brand-red">
              {error}
            </p>
          )}

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button type="button" className="btn btn-ghost" onClick={() => setStep(0)}>
              ← Volver
            </button>
            <button
              type="button"
              className="btn btn-red"
              disabled={!canSubmit || saving}
              onClick={submit}
            >
              {saving ? "Guardando…" : "Subir solicitud"}
            </button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="space-y-5">
          <div className="card border-brand-green/40 p-6 text-center">
            <p className="text-4xl" aria-hidden>
              ✅
            </p>
            <h2 className="mt-2 text-2xl font-extrabold text-brand-green">
              ¡Tu solicitud quedó registrada!
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-muted">
              Ya aparece en el mapa para que quienes quieren ayudar puedan verla y comprometerse.
              Puedes volver a reportar nuevas necesidades cuando las tengas.
            </p>
            <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/quiero-ayudar" className="btn btn-blue">
                Ver el mapa de ayudas
              </Link>
              <Link href="/" className="btn btn-ghost">
                Volver al inicio
              </Link>
            </div>
          </div>

          <ShareBox title="Ayúdanos a que más personas se enteren" />
        </section>
      )}
    </div>
  );
}

function TypeCard({
  icon,
  title,
  description,
  active,
  onClick,
}: {
  icon: string;
  title: string;
  description: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`card flex items-start gap-3 p-4 text-left transition ${
        active ? "border-2 border-brand-blue bg-brand-blue/6" : "hover:border-brand-blue/60"
      }`}
    >
      <span aria-hidden className="text-3xl">
        {icon}
      </span>
      <span>
        <span className="block text-lg font-extrabold text-brand-dark">{title}</span>
        <span className="block text-sm text-muted">{description}</span>
      </span>
    </button>
  );
}
