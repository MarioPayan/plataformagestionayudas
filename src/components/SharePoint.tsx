"use client";

import { useState } from "react";

type Props = {
  locationId: string;
  locationName: string;
};

/**
 * Compartir un punto concreto del mapa (no toda la plataforma).
 * El enlace abre "Quiero ayudar" con ese lugar ya seleccionado.
 */
export default function SharePoint({ locationId, locationName }: Props) {
  const [copied, setCopied] = useState(false);

  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const url = `${origin}/quiero-ayudar?lugar=${encodeURIComponent(locationId)}`;
  const text = `Este lugar necesita ayuda: ${locationName}. Mira qué se necesita y comprométete con un aporte en la Plataforma para la Gestión de Ayudas.`;

  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(text);

  const networks = [
    { name: "WhatsApp", icon: "💬", href: `https://wa.me/?text=${encodedText}%20${encodedUrl}` },
    { name: "Facebook", icon: "📘", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
    { name: "X", icon: "✖️", href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}` },
    { name: "Telegram", icon: "✈️", href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}` },
  ];

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="text-xs font-bold tracking-wide text-brand-dark uppercase">
        Compartir solo este lugar
      </p>
      <p className="mt-0.5 text-xs text-muted">
        El enlace abre la plataforma con este punto ya seleccionado.
      </p>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {networks.map((network) => (
          <a
            key={network.name}
            href={network.href}
            target="_blank"
            rel="noopener noreferrer"
            title={`Compartir por ${network.name}`}
            className="flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-brand-dark hover:border-brand-blue hover:text-brand-blue"
          >
            <span aria-hidden>{network.icon}</span>
            {network.name}
          </a>
        ))}
        <button
          type="button"
          onClick={copyLink}
          className="flex min-h-9 items-center gap-1.5 rounded-lg border border-brand-blue bg-brand-blue px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#327aa3]"
        >
          <span aria-hidden>🔗</span>
          {copied ? "¡Copiado!" : "Copiar enlace"}
        </button>
      </div>
    </div>
  );
}
