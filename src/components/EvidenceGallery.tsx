"use client";

import { useState } from "react";
import Modal from "@/components/Modal";
import { downloadUrl } from "@/lib/evidence";
import type { EvidenceItem } from "@/lib/aggregate";

/** Fotos y videos de las entregas, como se ven en el mapa. */
export default function EvidenceGallery({ evidence }: { evidence: EvidenceItem[] }) {
  const [abierta, setAbierta] = useState<EvidenceItem | null>(null);

  if (evidence.length === 0) return null;

  return (
    <div className="card border-brand-green/40 p-4">
      <p className="text-xs font-bold tracking-wide text-brand-dark uppercase">
        📸 Evidencias de la entrega
      </p>
      <p className="mt-0.5 text-xs text-muted">
        {evidence.length} {evidence.length === 1 ? "archivo" : "archivos"} · toca para verlo en
        grande
      </p>

      <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {evidence.map((file, indice) => (
          <li key={file.id} className="relative">
            <button
              type="button"
              onClick={() => setAbierta(file)}
              className="group relative block aspect-square w-full overflow-hidden rounded-lg border border-line bg-canvas"
              aria-label={file.kind === "VIDEO" ? "Ver el video" : "Ver la foto"}
            >
              {file.kind === "VIDEO" ? (
                <>
                  <video
                    src={file.url}
                    className="h-full w-full object-cover"
                    muted
                    playsInline
                    preload="metadata"
                  />
                  <span
                    aria-hidden
                    className="absolute inset-0 grid place-items-center bg-brand-dark/35 text-2xl text-white"
                  >
                    ▶
                  </span>
                </>
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={file.url}
                  alt="Evidencia de la entrega"
                  loading="lazy"
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
              )}
            </button>
            <a
              href={downloadUrl(file.url, file.kind === "VIDEO" ? "VIDEO" : "FOTO", indice + 1, file.mimeType)}
              download
              aria-label="Descargar este archivo"
              title="Descargar"
              className="absolute right-1 bottom-1 grid h-7 w-7 place-items-center rounded-full border border-line bg-white/95 text-xs text-brand-blue no-underline shadow hover:border-brand-blue"
            >
              ⬇
            </a>
          </li>
        ))}
      </ul>

      {abierta && (
        <Modal
          title={abierta.kind === "VIDEO" ? "Video de la entrega" : "Foto de la entrega"}
          onClose={() => setAbierta(null)}
        >
          {abierta.kind === "VIDEO" ? (
            <video src={abierta.url} controls playsInline className="max-h-[70vh] w-full rounded-lg" />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={abierta.url}
              alt="Evidencia de la entrega"
              className="max-h-[70vh] w-full rounded-lg object-contain"
            />
          )}
          <p className="mt-3 flex flex-wrap justify-center gap-3 text-sm">
            <a
              href={downloadUrl(
                abierta.url,
                abierta.kind === "VIDEO" ? "VIDEO" : "FOTO",
                evidence.indexOf(abierta) + 1,
                abierta.mimeType,
              )}
              download
              className="btn btn-ghost !py-2 !text-sm"
            >
              ⬇ Descargar
            </a>
            <a
              href={abierta.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost !py-2 !text-sm"
            >
              Abrir en otra pestaña
            </a>
          </p>
        </Modal>
      )}
    </div>
  );
}
