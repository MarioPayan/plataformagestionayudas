"use client";

import { useRef, useState } from "react";
import Modal from "@/components/Modal";
import {
  ACCEPT_ATTRIBUTE,
  MAX_EVIDENCE_PER_LOCATION,
  MAX_PHOTO_BYTES,
  MAX_VIDEO_BYTES,
  PHOTO_MAX_SIDE,
  PHOTO_QUALITY,
  describeRejection,
  downloadUrl,
  formatBytes,
} from "@/lib/evidence";
import type { EvidenceItem } from "@/lib/aggregate";

/**
 * Reduce una foto antes de subirla: una foto de celular pesa varios megas y
 * para una evidencia sobra con 1920 px. Si el navegador no puede abrirla
 * (pasa con algunos HEIC), se sube tal cual.
 */
async function shrinkPhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;

  try {
    const bitmap = await createImageBitmap(file);
    const escala = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const ancho = Math.round(bitmap.width * escala);
    const alto = Math.round(bitmap.height * escala);

    const lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const contexto = lienzo.getContext("2d");
    if (!contexto) return file;
    contexto.drawImage(bitmap, 0, 0, ancho, alto);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      lienzo.toBlob(resolve, "image/jpeg", PHOTO_QUALITY),
    );
    if (!blob || blob.size >= file.size) return file;

    const nombre = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], nombre, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

type Props = {
  locationId: string;
  code: string;
  initialEvidence: EvidenceItem[];
  storageReady: boolean;
};

export default function EvidenceUploader({
  locationId,
  code,
  initialEvidence,
  storageReady,
}: Props) {
  const [evidence, setEvidence] = useState<EvidenceItem[]>(initialEvidence);
  const [subiendo, setSubiendo] = useState<{ nombre: string; porcentaje: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [porBorrar, setPorBorrar] = useState<EvidenceItem | null>(null);
  const [revision, setRevision] = useState<
    { paso: string; ok: boolean; detalle?: string }[] | null
  >(null);
  const [revisando, setRevisando] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const revisarConfiguracion = async () => {
    setRevisando(true);
    setRevision(null);
    try {
      const res = await fetch("/api/almacenamiento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json()) as { pasos?: { paso: string; ok: boolean; detalle?: string }[] };
      setRevision(data.pasos ?? [{ paso: "Revisión", ok: false, detalle: "Sin respuesta." }]);
    } catch {
      setRevision([{ paso: "Revisión", ok: false, detalle: "No pudimos hacer la revisión." }]);
    } finally {
      setRevisando(false);
    }
  };

  const disponibles = MAX_EVIDENCE_PER_LOCATION - evidence.length;

  const subirUno = async (original: File) => {
    const file = await shrinkPhoto(original);

    const rechazo = describeRejection(file.name, file.type, file.size);
    if (rechazo) throw new Error(rechazo);

    // 1. Permiso de subida
    const ticketRes = await fetch(`/api/locations/${locationId}/evidence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      }),
    });
    const ticket = (await ticketRes.json()) as {
      error?: string;
      path?: string;
      signedUrl?: string;
    };
    if (!ticketRes.ok || !ticket.signedUrl || !ticket.path) {
      throw new Error(ticket.error ?? "No pudimos preparar la subida.");
    }

    // 2. El archivo va directo al almacenamiento, con barra de progreso
    await new Promise<void>((resolve, reject) => {
      const peticion = new XMLHttpRequest();
      peticion.open("PUT", ticket.signedUrl!);
      peticion.setRequestHeader("Content-Type", file.type);
      peticion.upload.onprogress = (evento) => {
        if (evento.lengthComputable) {
          setSubiendo({
            nombre: original.name,
            porcentaje: Math.round((evento.loaded / evento.total) * 100),
          });
        }
      };
      peticion.onload = () =>
        peticion.status >= 200 && peticion.status < 300
          ? resolve()
          : reject(new Error(`El almacenamiento rechazó el archivo (código ${peticion.status}).`));
      peticion.onerror = () => reject(new Error("Se cortó la conexión mientras subía el archivo."));
      peticion.send(file);
    });

    // 3. Queda registrado para que se vea en el mapa
    const registroRes = await fetch(`/api/locations/${locationId}/evidence`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, path: ticket.path, mimeType: file.type, sizeBytes: file.size }),
    });
    const registro = (await registroRes.json()) as { error?: string; evidence?: EvidenceItem };
    if (!registroRes.ok || !registro.evidence) {
      throw new Error(registro.error ?? "El archivo subió pero no quedó registrado.");
    }

    setEvidence((actuales) => [...actuales, registro.evidence!]);
  };

  const alElegirArchivos = async (lista: FileList | null) => {
    if (!lista || lista.length === 0) return;
    setError(null);

    const archivos = [...lista];
    if (archivos.length > disponibles) {
      setError(
        `Puedes subir ${disponibles} ${disponibles === 1 ? "archivo más" : "archivos más"} ` +
          `(el máximo por lugar es ${MAX_EVIDENCE_PER_LOCATION}).`,
      );
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    for (const archivo of archivos) {
      setSubiendo({ nombre: archivo.name, porcentaje: 0 });
      try {
        await subirUno(archivo);
      } catch (fallo) {
        setError(fallo instanceof Error ? fallo.message : "No pudimos subir el archivo.");
        break;
      }
    }

    setSubiendo(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const eliminar = async (file: EvidenceItem) => {
    setPorBorrar(null);
    setError(null);
    try {
      const res = await fetch(`/api/locations/${locationId}/evidence/${file.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "No pudimos eliminar la evidencia.");
      setEvidence((actuales) => actuales.filter((e) => e.id !== file.id));
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : "No pudimos eliminar la evidencia.");
    }
  };

  return (
    <div className="card p-4">
      <p className="field-label !mb-1">
        Evidencias <span className="font-normal text-muted">(opcional)</span>
      </p>
      <p className="mb-3 text-xs text-muted">
        Hasta {MAX_EVIDENCE_PER_LOCATION} fotos o videos de la entrega. Fotos hasta{" "}
        {formatBytes(MAX_PHOTO_BYTES)} y videos hasta {formatBytes(MAX_VIDEO_BYTES)} (cerca de un
        minuto). Se guardan apenas terminan de subir.
      </p>

      {!storageReady ? (
        <p className="rounded-lg bg-brand-yellow/20 px-3 py-2.5 text-sm text-brand-dark">
          Para subir evidencias falta configurar el almacenamiento de archivos. Quien administra la
          plataforma encuentra los pasos en el README.
        </p>
      ) : (
        <>
          {evidence.length > 0 && (
            <ul className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {evidence.map((file, indice) => (
                <li key={file.id} className="relative">
                  <span className="block aspect-square overflow-hidden rounded-lg border border-line bg-canvas">
                    {file.kind === "VIDEO" ? (
                      <video src={file.url} className="h-full w-full object-cover" muted playsInline preload="metadata" />
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={file.url} alt="" className="h-full w-full object-cover" />
                    )}
                  </span>
                  {file.kind === "VIDEO" && (
                    <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center text-xl text-white drop-shadow">
                      ▶
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setPorBorrar(file)}
                    aria-label="Eliminar esta evidencia"
                    className="absolute -top-2 -right-2 grid h-7 w-7 place-items-center rounded-full border border-line bg-white text-sm text-brand-red shadow hover:border-brand-red"
                  >
                    ✕
                  </button>
                  <a
                    href={downloadUrl(file.url, file.kind === "VIDEO" ? "VIDEO" : "FOTO", indice + 1, file.mimeType)}
                    download
                    aria-label="Descargar esta evidencia"
                    title="Descargar"
                    className="absolute -top-2 -left-2 grid h-7 w-7 place-items-center rounded-full border border-line bg-white text-xs text-brand-blue no-underline shadow hover:border-brand-blue"
                  >
                    ⬇
                  </a>
                </li>
              ))}
            </ul>
          )}

          {subiendo ? (
            <div className="rounded-lg border border-line bg-canvas p-3">
              <p className="truncate text-sm font-semibold text-brand-dark">
                Subiendo {subiendo.nombre}…
              </p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-brand-blue transition-[width]"
                  style={{ width: `${subiendo.porcentaje}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-muted">{subiendo.porcentaje}%</p>
            </div>
          ) : (
            <>
              <input
                ref={inputRef}
                id="evidencias"
                type="file"
                multiple
                accept={ACCEPT_ATTRIBUTE}
                className="sr-only"
                onChange={(evento) => void alElegirArchivos(evento.target.files)}
              />
              <label
                htmlFor="evidencias"
                className={`btn btn-ghost w-full sm:w-auto ${
                  disponibles <= 0 ? "pointer-events-none opacity-50" : ""
                }`}
              >
                📎 Agregar fotos o videos
              </label>
              <span className="ml-3 text-xs text-muted">
                {evidence.length} de {MAX_EVIDENCE_PER_LOCATION}
              </span>
            </>
          )}
        </>
      )}

      {error && (
        <div className="mt-3">
          <p role="alert" className="text-sm font-semibold text-brand-red">
            {error}
          </p>
          <button
            type="button"
            className="btn btn-ghost mt-2 !py-1.5 !text-sm"
            onClick={() => void revisarConfiguracion()}
            disabled={revisando}
          >
            {revisando ? "Revisando…" : "🔎 Revisar la configuración del almacenamiento"}
          </button>
        </div>
      )}

      {revision && (
        <ul className="mt-3 space-y-1.5 rounded-lg border border-line bg-canvas p-3 text-sm">
          {revision.map((paso) => (
            <li key={paso.paso} className="flex gap-2">
              <span aria-hidden>{paso.ok ? "✅" : "❌"}</span>
              <span>
                <span className="font-semibold text-brand-dark">{paso.paso}</span>
                {paso.detalle && <span className="block text-xs text-muted">{paso.detalle}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}

      {porBorrar && (
        <Modal title="¿Eliminar esta evidencia?" onClose={() => setPorBorrar(null)}>
          <p className="text-sm text-muted">
            {porBorrar.kind === "VIDEO" ? "El video" : "La foto"} se borra del todo y deja de verse
            en el mapa.
          </p>
          <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" className="btn btn-ghost" onClick={() => setPorBorrar(null)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-red" onClick={() => void eliminar(porBorrar)}>
              Sí, eliminar
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
