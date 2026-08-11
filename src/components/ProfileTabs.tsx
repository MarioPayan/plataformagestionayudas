"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import ShareBox from "@/components/ShareBox";
import { formatCop } from "@/lib/aggregate";

export type ProfileContribution = {
  id: string;
  type: "ARTICULOS" | "DINERO";
  status: "COMPROMETIDO" | "ENTREGADO";
  amountCop: number | null;
  createdAt: string;
  deliveredAt: string | null;
  locationName: string;
  locationReference: string | null;
  items: { id: string; label: string; icon: string; quantity: number; unitLabel: string }[];
};

export default function ProfileTabs({
  contributions,
}: {
  contributions: ProfileContribution[];
}) {
  const [tab, setTab] = useState<"estado" | "compartir">("estado");

  return (
    <div>
      <div role="tablist" aria-label="Secciones del perfil" className="flex gap-2">
        <TabButton active={tab === "estado"} onClick={() => setTab("estado")}>
          Estado de mi aporte
        </TabButton>
        <TabButton active={tab === "compartir"} onClick={() => setTab("compartir")}>
          Compartir
        </TabButton>
      </div>

      <div className="mt-5">
        {tab === "estado" ? (
          <ContributionList contributions={contributions} />
        ) : (
          <ShareBox title="Comparte la plataforma" />
        )}
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`flex-1 rounded-xl border-2 px-4 py-2.5 text-sm font-bold transition sm:flex-none ${
        active
          ? "border-brand-dark bg-brand-dark text-white"
          : "border-line bg-white text-brand-dark hover:border-brand-dark"
      }`}
    >
      {children}
    </button>
  );
}

function ContributionList({ contributions }: { contributions: ProfileContribution[] }) {
  if (contributions.length === 0) {
    return (
      <div className="card p-5 text-sm text-muted">
        Todavía no tienes aportes registrados.{" "}
        <Link href="/quiero-ayudar" className="font-semibold text-brand-blue hover:underline">
          Busca un lugar para ayudar
        </Link>
        .
      </div>
    );
  }

  return (
    <ul className="space-y-4">
      {contributions.map((contribution) => (
        <ContributionCard key={contribution.id} contribution={contribution} />
      ))}
    </ul>
  );
}

function ContributionCard({ contribution }: { contribution: ProfileContribution }) {
  const router = useRouter();
  const [status, setStatus] = useState(contribution.status);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const markDelivered = async () => {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/contributions/${contribution.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ENTREGADO" }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "No pudimos actualizar el estado.");
      setStatus("ENTREGADO");
      router.refresh();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Ocurrió un error.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-wide text-brand-blue uppercase">
            {contribution.type === "DINERO" ? "Aporte en dinero" : "Aporte en artículos"}
          </p>
          <p className="text-lg font-extrabold text-brand-dark">{contribution.locationName}</p>
          {contribution.locationReference && (
            <p className="text-sm text-muted">{contribution.locationReference}</p>
          )}
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            status === "ENTREGADO"
              ? "bg-brand-green/15 text-brand-green"
              : "bg-brand-yellow/25 text-brand-dark"
          }`}
        >
          {status === "ENTREGADO" ? "✅ Aporte entregado" : "⏳ Comprometido"}
        </span>
      </div>

      <div className="mt-3">
        {contribution.type === "DINERO" ? (
          <p className="text-xl font-extrabold text-brand-dark">
            {formatCop(contribution.amountCop ?? 0)}
          </p>
        ) : (
          <ul className="space-y-1 text-sm">
            {contribution.items.map((item) => (
              <li key={item.id} className="flex items-center gap-2">
                <span aria-hidden>{item.icon}</span>
                <span className="font-semibold text-brand-dark">{item.label}</span>
                <span className="text-muted">
                  · {item.quantity} {item.unitLabel.toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <p className="mt-3 text-sm text-brand-red">{error}</p>}

      <div className="mt-4">
        {status === "COMPROMETIDO" ? (
          <button className="btn btn-green w-full sm:w-auto" onClick={markDelivered} disabled={saving}>
            {saving ? "Actualizando…" : "Marcar como aporte entregado"}
          </button>
        ) : (
          <p className="text-sm text-muted">
            ¡Gracias! Tu aporte ya suma en la columna de entregados de ese lugar.
          </p>
        )}
      </div>
    </li>
  );
}
