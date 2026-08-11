"use client";

import { useState } from "react";

const SHARE_TEXT =
  "Únete a la Plataforma para la Gestión de Ayudas: organicemos entre todos la ayuda para las zonas afectadas por el terremoto del 10 de agosto en Colombia.";

function shareUrl(): string {
  if (typeof window === "undefined") return "https://plataformagestionayudas.co";
  return window.location.origin;
}

export default function ShareBox({ title = "Comparte la plataforma" }: { title?: string }) {
  const [copied, setCopied] = useState(false);

  const url = shareUrl();
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(SHARE_TEXT);

  const networks = [
    { name: "WhatsApp", icon: "💬", href: `https://wa.me/?text=${encodedText}%20${encodedUrl}` },
    { name: "Facebook", icon: "📘", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
    { name: "X", icon: "✖️", href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}` },
    { name: "Telegram", icon: "✈️", href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}` },
    { name: "LinkedIn", icon: "💼", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
    { name: "Correo", icon: "✉️", href: `mailto:?subject=${encodeURIComponent("Ayudemos juntos")}&body=${encodedText}%20${encodedUrl}` },
  ];

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${SHARE_TEXT} ${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="card border-brand-blue/30 p-5">
      <h3 className="text-lg font-extrabold text-brand-dark">{title}</h3>
      <p className="mt-1 text-sm text-muted">
        Entre más personas la conozcan, más rápido llega la ayuda a donde se necesita.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {networks.map((network) => (
          <a
            key={network.name}
            href={network.href}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost !px-3.5 !py-2 !text-sm"
          >
            <span aria-hidden>{network.icon}</span>
            {network.name}
          </a>
        ))}
        <button type="button" onClick={copyLink} className="btn btn-blue !px-3.5 !py-2 !text-sm">
          <span aria-hidden>🔗</span>
          {copied ? "¡Enlace copiado!" : "Copiar enlace"}
        </button>
      </div>
    </section>
  );
}
