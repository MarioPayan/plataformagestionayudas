"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import type { MapCanvasProps } from "./types";

const GoogleMapCanvas = dynamic(() => import("./GoogleMapCanvas"), {
  ssr: false,
  loading: () => <MapPlaceholder />,
});

const LeafletMapCanvas = dynamic(() => import("./LeafletMapCanvas"), {
  ssr: false,
  loading: () => <MapPlaceholder />,
});

function MapPlaceholder() {
  return (
    <div className="grid h-full w-full place-items-center bg-[#dfe8ef] text-sm text-muted">
      Cargando mapa…
    </div>
  );
}

export default function MapView(props: MapCanvasProps & { className?: string }) {
  const { className, ...canvasProps } = props;
  const hasGoogleKey = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY);
  const [googleFailed, setGoogleFailed] = useState(false);
  const handleFailure = useCallback(() => setGoogleFailed(true), []);

  const useGoogle = hasGoogleKey && !googleFailed;

  return (
    <div className={className}>
      <div className="relative h-full w-full overflow-hidden rounded-xl border border-line bg-[#dfe8ef]">
        {useGoogle ? (
          <GoogleMapCanvas {...canvasProps} onFailure={handleFailure} />
        ) : (
          <LeafletMapCanvas {...canvasProps} />
        )}

        <div className="pointer-events-none absolute bottom-2 left-2 z-[500] flex flex-wrap gap-2 text-[11px] font-semibold">
          <Legend color="#D9443E" label="Falta ayuda" />
          <Legend color="#F2C037" label="Ayuda parcial" />
          <Legend color="#3A7D48" label="Ayuda completa" />
        </div>
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-white/95 px-2 py-1 text-brand-dark shadow-sm">
      <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}
