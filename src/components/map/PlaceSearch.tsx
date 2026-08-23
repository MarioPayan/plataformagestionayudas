"use client";

import { useEffect, useRef, useState } from "react";
import type { GeocodeResult } from "@/app/api/geocode/route";
import type { LatLng } from "./types";

type Props = {
  onPick: (point: LatLng & { name: string }) => void;
};

/**
 * Buscador de lugares por nombre (OpenStreetMap / Nominatim).
 * Sirve para llegar al sitio en el mapa cuando se conoce el nombre pero no
 * se sabe exactamente dónde queda.
 */
export default function PlaceSearch({ onPick }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);

  // Cierra la lista al tocar fuera del buscador o al presionar Escape.
  useEffect(() => {
    const onDocumentPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocumentPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocumentPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const search = async (term: string) => {
    const text = term.trim();
    if (text.length < 3) {
      setMessage("Escribe al menos 3 letras.");
      setResults([]);
      setOpen(true);
      return;
    }

    const id = ++requestId.current;
    setLoading(true);
    setMessage(null);
    setOpen(true);

    try {
      const response = await fetch(`/api/geocode?q=${encodeURIComponent(text)}`);
      const data = (await response.json()) as { results: GeocodeResult[]; error?: string };
      if (id !== requestId.current) return; // llegó una búsqueda más nueva

      setResults(data.results);
      if (data.error) setMessage(data.error);
      else if (data.results.length === 0) {
        setMessage("No encontramos ese lugar. Prueba con el municipio o el departamento.");
      }
    } catch {
      if (id === requestId.current) {
        setMessage("No pudimos buscar en este momento. Ubica el punto manualmente en el mapa.");
        setResults([]);
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  };

  const pick = (result: GeocodeResult) => {
    onPick({ lat: result.lat, lng: result.lng, name: result.name });
    setQuery(result.name);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void search(query);
        }}
        className="flex gap-2"
        role="search"
      >
        <label className="sr-only" htmlFor="buscar-lugar">
          Buscar un lugar por su nombre
        </label>
        <input
          id="buscar-lugar"
          className="field"
          type="search"
          autoComplete="off"
          placeholder="Buscar por nombre: municipio, vereda, barrio…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => {
            if (results.length > 0 || message) setOpen(true);
          }}
        />
        <button type="submit" className="btn btn-blue !px-4" disabled={loading}>
          <span aria-hidden>🔍</span>
          <span className="sr-only sm:not-sr-only">{loading ? "Buscando…" : "Buscar"}</span>
        </button>
      </form>

      {open && (results.length > 0 || message) && (
        <div className="card absolute z-[600] mt-1.5 max-h-72 w-full overflow-y-auto p-1 shadow-lg">
          {message && <p className="px-3 py-2 text-sm text-muted">{message}</p>}

          <ul>
            {results.map((result) => (
              <li key={result.id}>
                <button
                  type="button"
                  onClick={() => pick(result)}
                  className="flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left hover:bg-brand-blue/10"
                >
                  <span aria-hidden className="pt-0.5">
                    📍
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-brand-dark">
                      {result.name}
                    </span>
                    {result.detail && (
                      <span className="block truncate text-xs text-muted">{result.detail}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <p className="border-t border-line px-3 py-1.5 text-[11px] text-muted">
            Resultados de OpenStreetMap. Al elegir uno, el mapa se acerca a ese lugar.
          </p>
        </div>
      )}
    </div>
  );
}
