"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import MapView from "@/components/map/MapView";
import RegisterPanel from "@/components/RegisterPanel";
import ShareBox from "@/components/ShareBox";
import SharePoint from "@/components/SharePoint";
import Modal from "@/components/Modal";
import EvidenceGallery from "@/components/EvidenceGallery";
import NoteTooltip from "@/components/NoteTooltip";
import UpdateAidTable from "@/components/UpdateAidTable";
import { formatCop } from "@/lib/format";
import type { LocationDetail, LocationPin } from "@/lib/aggregate";

type Tab = "ARTICULOS" | "DINERO";
type Stage = "browse" | "actualizar" | "moneyForm" | "bankInfo" | "register" | "done";

export default function HelpFlow({
  pins: initialPins,
  isLoggedIn,
  storageReady,
  initialLocationId = null,
  initialDetail = null,
}: {
  pins: LocationPin[];
  isLoggedIn: boolean;
  /** Indica si el almacenamiento de evidencias está configurado. */
  storageReady: boolean;
  /** Lugar preseleccionado al abrir un enlace compartido (?lugar=...). */
  initialLocationId?: string | null;
  initialDetail?: LocationDetail | null;
}) {
  const [pins, setPins] = useState(initialPins);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(initialLocationId);
  const [detail, setDetail] = useState<LocationDetail | null>(initialDetail);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [tab, setTab] = useState<Tab>("ARTICULOS");
  const [stage, setStage] = useState<Stage>("browse");

  const [amount, setAmount] = useState("");
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Código que habilita la actualización de conseguido / entregado.
  const [askingCode, setAskingCode] = useState(false);
  const [code, setCode] = useState("");

  const refreshPins = useCallback(async () => {
    const response = await fetch("/api/locations");
    if (response.ok) {
      const data = (await response.json()) as { pins: LocationPin[] };
      setPins(data.pins);
    }
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    setLoadingDetail(true);
    try {
      const response = await fetch(`/api/locations/${id}`);
      if (response.ok) {
        const data = (await response.json()) as { location: LocationDetail };
        setDetail(data.location);
      }
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const selectPin = (pin: LocationPin) => {
    setSelectedPinId(pin.id);
    void loadDetail(pin.id);
    setStage("browse");
    setTab("ARTICULOS");
    setAmount("");
    setCopied(false);
    setError(null);
  };

  const amountValue = Number(amount);
  const canCommitMoney = Number.isInteger(amountValue) && amountValue > 0;

  const saveContribution = async (type: Tab) => {
    if (!selectedPinId) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId: selectedPinId,
          type,
          amountCop: type === "DINERO" ? amountValue : undefined,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "No pudimos guardar tu aporte.");

      await Promise.all([loadDetail(selectedPinId), refreshPins()]);
      setStage(type === "DINERO" ? "bankInfo" : isLoggedIn ? "done" : "register");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Ocurrió un error.");
    } finally {
      setSaving(false);
    }
  };

  const copyBankInfo = async () => {
    if (!detail) return;
    const text = [
      `Aporte para: ${detail.name}`,
      detail.reference ? `Referencia: ${detail.reference}` : null,
      `Monto que me comprometo a aportar: ${formatCop(amountValue)}`,
      "",
      "Datos para la transferencia:",
      detail.money.bankInfo ?? "Sin información bancaria registrada.",
      "",
      "Persona de contacto:",
      `Nombre: ${detail.money.contactName ?? "—"}`,
      `Celular: ${detail.money.contactPhone ?? "—"}`,
      `Correo: ${detail.money.contactEmail ?? "—"}`,
    ]
      .filter((line) => line !== null)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Si el navegador bloquea el portapapeles, igual dejamos continuar.
    }
    setCopied(true);
  };

  const selectedPin = useMemo(
    () => pins.find((pin) => pin.id === selectedPinId) ?? null,
    [pins, selectedPinId],
  );

  // La tabla editable necesita ancho: reemplaza la pantalla partida.
  if (stage === "actualizar" && detail) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        <UpdateAidTable
          locationId={detail.id}
          locationName={detail.name}
          items={detail.items}
          initialComments={detail.comments}
          evidence={detail.evidence}
          storageReady={storageReady}
          code={code}
          onCancel={() => {
            setStage("browse");
            setCode("");
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="mb-5">
        <Link href="/" className="text-sm font-semibold text-brand-blue hover:underline">
          ← Volver al inicio
        </Link>
        <h1 className="mt-2 text-2xl font-extrabold text-brand-green sm:text-3xl">Quiero ayudar</h1>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ---------- Mitad izquierda: ¿Dónde? ---------- */}
        <section>
          <h2 className="text-lg font-extrabold text-brand-dark">
            ¿Dónde? <span className="text-sm font-normal text-muted">— Selecciona uno de los lugares que necesita ayuda</span>
          </h2>
          <MapView
            className="mt-3 h-[42vh] min-h-[300px] w-full lg:h-[600px]"
            pins={pins}
            selectedPinId={selectedPinId}
            onSelectPin={selectPin}
          />
          {selectedPin && (
            <div className="card mt-3 p-4">
              <SharePoint locationId={selectedPin.id} locationName={selectedPin.name} />
            </div>
          )}
          {pins.length === 0 && (
            <p className="mt-3 rounded-xl border border-dashed border-line bg-white/70 p-4 text-sm text-muted">
              Todavía no hay lugares reportados.{" "}
              <Link href="/necesito-ayuda" className="font-semibold text-brand-blue hover:underline">
                Reporta uno aquí
              </Link>
              .
            </p>
          )}
        </section>

        {/* ---------- Mitad derecha: ¿Cómo? ---------- */}
        <section>
          <h2 className="text-lg font-extrabold text-brand-dark">¿Cómo?</h2>

          {!selectedPin && (
            <p className="mt-3 rounded-xl border border-dashed border-line bg-white/70 p-5 text-sm text-muted">
              👈 Toca un pin en el mapa para ver qué se necesita en ese lugar.
            </p>
          )}

          {selectedPin && (
            <div className="mt-3 space-y-4">
              <div className="card p-4">
                <p className="text-xs font-bold tracking-wide text-brand-blue uppercase">Lugar seleccionado</p>
                <p className="text-lg font-extrabold text-brand-dark">{selectedPin.name}</p>
                {selectedPin.reference && <p className="text-sm text-muted">{selectedPin.reference}</p>}
                {selectedPin.contactInfo && (
                  <p className="mt-1 text-sm text-muted">
                    <span className="font-semibold text-brand-dark">Contacto en el lugar:</span>{" "}
                    {selectedPin.contactInfo}
                  </p>
                )}
              </div>

              <div role="tablist" aria-label="Tipo de ayuda" className="flex gap-2">
                {(["ARTICULOS", "DINERO"] as Tab[]).map((value) => (
                  <button
                    key={value}
                    role="tab"
                    aria-selected={tab === value}
                    onClick={() => {
                      setTab(value);
                      setStage("browse");
                      setError(null);
                    }}
                    className={`flex-1 rounded-xl border-2 px-4 py-2.5 text-sm font-bold transition ${
                      tab === value
                        ? "border-brand-blue bg-brand-blue text-white"
                        : "border-line bg-white text-brand-dark hover:border-brand-blue"
                    }`}
                  >
                    {value === "ARTICULOS" ? "📦 Artículos" : "💵 Dinero"}
                  </button>
                ))}
              </div>

              {loadingDetail && <p className="text-sm text-muted">Cargando información…</p>}

              {detail && stage === "browse" && tab === "ARTICULOS" && (
                <ItemsNeedsList
                  detail={detail}
                  onStart={() => {
                    setCode("");
                    setAskingCode(true);
                  }}
                />
              )}

              {detail && stage === "browse" && tab === "DINERO" && (
                <MoneyNeedsList
                  detail={detail}
                  onStart={() => {
                    setAmount("");
                    setStage("moneyForm");
                  }}
                />
              )}

              {stage === "moneyForm" && (
                <div className="card space-y-4 p-4">
                  <h3 className="font-extrabold text-brand-dark">¿Cuánto vas a aportar?</h3>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold text-brand-dark">$</span>
                    <input
                      className="field"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      placeholder="Ej. 200000"
                      value={amount}
                      onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, ""))}
                    />
                    <span className="font-semibold text-muted">COP</span>
                  </div>
                  {error && <p className="text-sm text-brand-red">{error}</p>}
                  <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                    <button className="btn btn-ghost" onClick={() => setStage("browse")}>
                      ← Volver
                    </button>
                    <button
                      className="btn btn-green"
                      disabled={!canCommitMoney || saving}
                      onClick={() => saveContribution("DINERO")}
                    >
                      {saving ? "Guardando…" : "Comprometerme con mi aporte"}
                    </button>
                  </div>
                </div>
              )}

              {stage === "bankInfo" && detail && (
                <div className="card space-y-3 p-4">
                  <h3 className="font-extrabold text-brand-dark">Datos para hacer tu transferencia</h3>
                  <p className="text-sm text-muted">
                    Te comprometiste con <strong className="text-brand-dark">{formatCop(amountValue)}</strong>.
                  </p>
                  <div className="rounded-xl bg-canvas p-3 text-sm whitespace-pre-wrap">
                    {detail.money.bankInfo ?? "Este lugar aún no registró datos bancarios."}
                  </div>
                  <dl className="grid gap-1 text-sm">
                    <Row label="Contacto" value={detail.money.contactName} />
                    <Row label="Celular" value={detail.money.contactPhone} />
                    <Row label="Correo" value={detail.money.contactEmail} />
                  </dl>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <button className="btn btn-yellow" onClick={copyBankInfo}>
                      {copied ? "✅ Información guardada" : "Guardar información"}
                    </button>
                    <button
                      className="btn btn-primary"
                      disabled={!copied}
                      onClick={() => setStage(isLoggedIn ? "done" : "register")}
                    >
                      Continuar
                    </button>
                  </div>
                  {copied && (
                    <p className="text-xs text-muted">
                      Copiamos los datos al portapapeles de tu dispositivo.
                    </p>
                  )}
                </div>
              )}

              {stage === "register" && (
                <div className="space-y-4">
                  <div className="card border-brand-green/40 p-4">
                    <p className="font-bold text-brand-green">✅ ¡Tu compromiso quedó guardado!</p>
                    <p className="mt-1 text-sm text-muted">
                      Regístrate o inicia sesión para marcar después que ya lo entregaste.
                    </p>
                  </div>
                  <RegisterPanel next="/perfil" />
                  <ShareBox title="Invita a más personas a ayudar" />
                </div>
              )}

              {stage === "done" && (
                <div className="space-y-4">
                  <div className="card border-brand-green/40 p-5 text-center">
                    <p className="text-4xl" aria-hidden>
                      🤝
                    </p>
                    <p className="mt-2 text-xl font-extrabold text-brand-green">¡Gracias por tu aporte!</p>
                    <p className="mt-1 text-sm text-muted">
                      Ya quedó registrado como comprometido. Cuando lo entregues, actualiza el estado
                      en tu perfil.
                    </p>
                    <div className="mt-4 flex flex-col justify-center gap-3 sm:flex-row">
                      <Link href="/perfil" className="btn btn-primary">
                        Ir a mi perfil
                      </Link>
                      <button className="btn btn-ghost" onClick={() => setStage("browse")}>
                        Ayudar en otro lugar
                      </button>
                    </div>
                  </div>
                  <ShareBox title="Invita a más personas a ayudar" />
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {askingCode && (
        <CodeModal
          onClose={() => setAskingCode(false)}
          onSuccess={(validCode) => {
            setCode(validCode);
            setAskingCode(false);
            setStage("actualizar");
            // La tabla es larga: si se abriera donde quedó el scroll, se
            // entraría por la mitad.
            window.scrollTo({ top: 0, behavior: "auto" });
          }}
        />
      )}
    </div>
  );
}

/** Pide el código antes de dejar editar las cantidades del punto. */
function CodeModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (code: string) => void;
}) {
  const [value, setValue] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!value.trim()) {
      setError("Escribe el código para continuar.");
      return;
    }

    setChecking(true);
    setError(null);
    try {
      const response = await fetch("/api/codigo-actualizacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: value }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "El código no es correcto.");
      onSuccess(value.trim());
    } catch (checkError) {
      setError(checkError instanceof Error ? checkError.message : "No pudimos verificar el código.");
      setChecking(false);
    }
  };

  return (
    <Modal title="Ingresa el código que te permitirá actualizar la información" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="field-label" htmlFor="codigo-actualizacion">
            Código de actualización
          </label>
          <input
            id="codigo-actualizacion"
            className="field"
            type="text"
            autoComplete="off"
            autoFocus
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setError(null);
            }}
          />
        </div>

        {error && (
          <p role="alert" className="text-sm font-semibold text-brand-red">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={checking}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={checking}>
            {checking ? "Verificando…" : "Continuar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex gap-2">
      <dt className="font-semibold text-brand-dark">{label}:</dt>
      <dd className="text-muted">{value ?? "—"}</dd>
    </div>
  );
}

function ItemsNeedsList({ detail, onStart }: { detail: LocationDetail; onStart: () => void }) {
  return (
    <div className="space-y-4">
      {detail.items.length === 0 ? (
        <div className="card p-4 text-sm text-muted">
          Este lugar todavía no tiene artículos registrados. Revisa la pestaña de dinero, o
          actualiza la información si sabes qué se necesita.
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))_auto] gap-2 border-b border-line bg-canvas px-3 py-2 text-xs font-bold text-brand-dark sm:grid">
            <span>Artículo</span>
            <span className="text-center">¿Qué se necesita?</span>
            <span className="text-center">¿Qué se ha conseguido?</span>
            <span className="text-center">¿Qué se ha entregado?</span>
            <span className="sr-only">Descripción</span>
          </div>

          <ul className="divide-y divide-line">
            {detail.items.map((item) => (
              <li
                key={`${item.matchKey}-${item.unit}`}
                className="grid gap-2 px-3 py-3 sm:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))_auto] sm:items-center"
              >
                <div className="flex items-start gap-2">
                  <span aria-hidden className="text-xl">
                    {item.icon}
                  </span>
                  <div>
                    <p className="font-semibold text-brand-dark">{item.label}</p>
                    <p className="text-xs text-muted">{item.unitLabel}</p>
                    {item.descriptions.length > 0 && (
                      <p className="mt-1 text-xs text-muted italic">“{item.descriptions[0]}”</p>
                    )}
                  </div>
                </div>
                <Metric label="Se necesita" value={item.needed} color="text-brand-red" />
                <Metric label="Conseguido" value={item.obtained} color="text-brand-yellow" />
                <Metric label="Entregado" value={item.delivered} color="text-brand-green" />

                {/* La descripción no ocupa columna: solo aparece en las filas
                    que la tienen, como tooltip al final de la fila. */}
                <div className="flex justify-end sm:justify-center">
                  {item.note ? <NoteTooltip note={item.note} /> : <span className="sr-only">Sin descripción</span>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {detail.comments && (
        <div className="card border-brand-yellow/50 p-4">
          <p className="text-xs font-bold tracking-wide text-brand-dark uppercase">
            💬 Comentarios sobre la entrega
          </p>
          <p className="mt-1.5 text-sm whitespace-pre-wrap text-muted">{detail.comments}</p>
        </div>
      )}

      <EvidenceGallery evidence={detail.evidence} />

      <div className="card border-brand-blue/40 p-4 text-center">
        <button className="btn btn-blue w-full sm:w-auto" onClick={onStart}>
          Actualizar ayudas conseguidas o entregadas
        </button>
        <p className="mt-2 text-xs text-muted">
          Necesitas el código de actualización que entrega el equipo coordinador.
        </p>
      </div>
    </div>
  );
}

function MoneyNeedsList({ detail, onStart }: { detail: LocationDetail; onStart: () => void }) {
  const { money } = detail;

  if (money.needed === 0 && money.obtained === 0) {
    return (
      <div className="card p-4 text-sm text-muted">
        Este lugar no ha solicitado dinero. Revisa la pestaña de artículos.
      </div>
    );
  }

  const progress = money.needed > 0 ? Math.min(100, (money.delivered / money.needed) * 100) : 0;
  const obtainedProgress =
    money.needed > 0 ? Math.min(100, (money.obtained / money.needed) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-4">
        <MoneyRow label="¿Cuánto se necesita?" value={money.needed} color="text-brand-red" />
        <MoneyRow label="¿Cuánto se ha conseguido?" value={money.obtained} color="text-brand-yellow" />
        <MoneyRow label="¿Cuánto se ha entregado?" value={money.delivered} color="text-brand-green" />

        <div className="space-y-1.5 pt-1" aria-hidden>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand-yellow" style={{ width: `${obtainedProgress}%` }} />
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand-green" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-[11px] text-muted">
            Barra amarilla: conseguido · Barra verde: entregado
          </p>
        </div>
      </div>

      <div className="card border-brand-green/40 p-4 text-center">
        <p className="font-bold text-brand-dark">Ya tomé mi decisión</p>
        <button className="btn btn-green mt-3 w-full sm:w-auto" onClick={onStart}>
          Hacer mi aporte
        </button>
      </div>
    </div>
  );
}

function Metric({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center justify-between sm:flex-col sm:justify-center">
      <span className="text-xs text-muted sm:hidden">{label}</span>
      <span className={`text-base font-extrabold ${color}`}>{value}</span>
    </div>
  );
}

function MoneyRow({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-sm font-semibold text-brand-dark">{label}</span>
      <span className={`text-lg font-extrabold ${color}`}>{formatCop(value)}</span>
    </div>
  );
}
