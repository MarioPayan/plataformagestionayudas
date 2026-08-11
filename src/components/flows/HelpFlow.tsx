"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import MapView from "@/components/map/MapView";
import ItemRowsEditor, {
  areRowsComplete,
  emptyRow,
  rowsToPayload,
  type ItemRow,
} from "@/components/ItemRowsEditor";
import RegisterPanel from "@/components/RegisterPanel";
import ShareBox from "@/components/ShareBox";
import { formatCop, type LocationDetail, type LocationPin } from "@/lib/aggregate";

type Tab = "ARTICULOS" | "DINERO";
type Stage = "browse" | "itemsForm" | "moneyForm" | "bankInfo" | "register" | "done";

export default function HelpFlow({
  pins: initialPins,
  isLoggedIn,
}: {
  pins: LocationPin[];
  isLoggedIn: boolean;
}) {
  const [pins, setPins] = useState(initialPins);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [detail, setDetail] = useState<LocationDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [tab, setTab] = useState<Tab>("ARTICULOS");
  const [stage, setStage] = useState<Stage>("browse");

  const [rows, setRows] = useState<ItemRow[]>([emptyRow()]);
  const [amount, setAmount] = useState("");
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    setRows([emptyRow()]);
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
          items: type === "ARTICULOS" ? rowsToPayload(rows, false) : undefined,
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
                    setRows([emptyRow()]);
                    setStage("itemsForm");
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

              {stage === "itemsForm" && (
                <div className="card space-y-4 p-4">
                  <h3 className="font-extrabold text-brand-dark">Mi aporte en artículos</h3>
                  <ItemRowsEditor
                    rows={rows}
                    onChange={setRows}
                    withDescription={false}
                    addLabel="Añadir otro aporte"
                    itemColumnLabel="¿Qué me comprometo a entregar?"
                    quantityColumnLabel="¿Cuánto me comprometo a entregar?"
                  />
                  {error && <p className="text-sm text-brand-red">{error}</p>}
                  <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                    <button className="btn btn-ghost" onClick={() => setStage("browse")}>
                      ← Volver
                    </button>
                    <button
                      className="btn btn-green"
                      disabled={!areRowsComplete(rows) || saving}
                      onClick={() => saveContribution("ARTICULOS")}
                    >
                      {saving ? "Guardando…" : "Comprometerme con mi aporte"}
                    </button>
                  </div>
                </div>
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
    </div>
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
  if (detail.items.length === 0) {
    return (
      <div className="card p-4 text-sm text-muted">
        Este lugar todavía no ha registrado artículos. Revisa la pestaña de dinero o vuelve pronto.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card overflow-hidden">
        <div className="hidden grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] gap-2 border-b border-line bg-canvas px-3 py-2 text-xs font-bold text-brand-dark sm:grid">
          <span>Artículo</span>
          <span className="text-center">¿Qué se necesita?</span>
          <span className="text-center">¿Qué se ha comprometido?</span>
          <span className="text-center">¿Qué se ha entregado?</span>
        </div>

        <ul className="divide-y divide-line">
          {detail.items.map((item) => (
            <li
              key={`${item.matchKey}-${item.unit}`}
              className="grid gap-2 px-3 py-3 sm:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] sm:items-center"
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
              <Metric label="Comprometido" value={item.committed} color="text-brand-yellow" />
              <Metric label="Entregado" value={item.delivered} color="text-brand-green" />
            </li>
          ))}
        </ul>
      </div>

      <div className="card border-brand-green/40 p-4 text-center">
        <p className="font-bold text-brand-dark">Ya tomé mi decisión</p>
        <button className="btn btn-green mt-3 w-full sm:w-auto" onClick={onStart}>
          Comprometerme con un aporte
        </button>
      </div>
    </div>
  );
}

function MoneyNeedsList({ detail, onStart }: { detail: LocationDetail; onStart: () => void }) {
  const { money } = detail;

  if (money.needed === 0 && money.committed === 0) {
    return (
      <div className="card p-4 text-sm text-muted">
        Este lugar no ha solicitado dinero. Revisa la pestaña de artículos.
      </div>
    );
  }

  const progress = money.needed > 0 ? Math.min(100, (money.delivered / money.needed) * 100) : 0;
  const committedProgress =
    money.needed > 0 ? Math.min(100, (money.committed / money.needed) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-4">
        <MoneyRow label="¿Cuánto se necesita?" value={money.needed} color="text-brand-red" />
        <MoneyRow label="¿Cuánto se ha comprometido?" value={money.committed} color="text-brand-yellow" />
        <MoneyRow label="¿Cuánto se ha entregado?" value={money.delivered} color="text-brand-green" />

        <div className="space-y-1.5 pt-1" aria-hidden>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand-yellow" style={{ width: `${committedProgress}%` }} />
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand-green" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-[11px] text-muted">
            Barra amarilla: comprometido · Barra verde: entregado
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
