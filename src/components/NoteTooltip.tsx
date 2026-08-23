"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Muestra la descripción de lo conseguido o entregado sin ocupar una columna.
 *
 * Se abre al pasar el mouse o al enfocar con el teclado, y el clic lo deja
 * fijo. Sin separar "pasar por encima" de "fijar", el clic en escritorio
 * cerraría el mismo tooltip que el mouse acaba de abrir.
 */
export default function NoteTooltip({ note }: { note: string }) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);
  const id = useId();

  const open = hovered || pinned;

  useEffect(() => {
    if (!pinned) return;
    const onDocumentPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setPinned(false);
    };
    document.addEventListener("mousedown", onDocumentPointerDown);
    return () => document.removeEventListener("mousedown", onDocumentPointerDown);
  }, [pinned]);

  return (
    <span
      ref={containerRef}
      className="relative inline-flex"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        aria-label="Ver la descripción de lo conseguido o entregado"
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        title={note}
        onClick={() => setPinned((value) => !value)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className={`grid h-7 w-7 place-items-center rounded-full border text-xs ${
          open ? "border-brand-blue bg-brand-blue/10" : "border-line"
        } text-brand-blue hover:border-brand-blue hover:bg-brand-blue/10`}
      >
        <span aria-hidden>💬</span>
      </button>

      {open && (
        <span
          id={id}
          role="tooltip"
          className="absolute right-0 bottom-full z-[700] mb-1.5 w-56 rounded-lg bg-brand-dark px-3 py-2 text-left text-xs leading-snug font-normal text-white shadow-lg"
        >
          {note}
        </span>
      )}
    </span>
  );
}
