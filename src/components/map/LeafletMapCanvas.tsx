"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker as LeafletMarker } from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  COLOMBIA_CENTER,
  COLOMBIA_ZOOM,
  pinColor,
  pinSvg,
  type MapCanvasProps,
} from "./types";

/**
 * Mapa de respaldo (OpenStreetMap) que se usa cuando no hay una llave de
 * Google Maps configurada, para que la plataforma siga siendo utilizable.
 */
export default function LeafletMapCanvas({
  pins,
  selectedPinId,
  onSelectPin,
  draftPoint,
  onPickPoint,
  focus,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const markersRef = useRef<Map<string, LeafletMarker>>(new Map());
  const draftMarkerRef = useRef<LeafletMarker | null>(null);
  const didFitRef = useRef(false);

  const selectRef = useRef(onSelectPin);
  const pickRef = useRef(onPickPoint);
  useEffect(() => {
    selectRef.current = onSelectPin;
    pickRef.current = onPickPoint;
  }, [onSelectPin, onPickPoint]);

  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const markers = markersRef.current;

    import("leaflet").then((L) => {
      if (cancelled || !containerRef.current || mapRef.current) return;
      leafletRef.current = L;

      const map = L.map(containerRef.current, {
        center: [COLOMBIA_CENTER.lat, COLOMBIA_CENTER.lng],
        zoom: COLOMBIA_ZOOM,
        zoomControl: true,
        scrollWheelZoom: true,
      });

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(map);

      map.on("click", (event) => {
        if (!pickRef.current) return;
        pickRef.current({ lat: event.latlng.lat, lng: event.latlng.lng });
      });

      mapRef.current = map;
      setReady(true);
    });

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markers.clear();
      draftMarkerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;

    const markers = markersRef.current;
    const seen = new Set<string>();

    for (const pin of pins) {
      seen.add(pin.id);
      const selected = pin.id === selectedPinId;
      const size: [number, number] = selected ? [40, 54] : [30, 41];
      const icon = L.divIcon({
        className: "pga-pin",
        html: pinSvg(pinColor(pin), selected),
        iconSize: size,
        iconAnchor: [size[0] / 2, size[1]],
      });

      let marker = markers.get(pin.id);
      if (!marker) {
        marker = L.marker([pin.lat, pin.lng], { icon, title: pin.name }).addTo(map);
        marker.on("click", () => selectRef.current(pin));
        markers.set(pin.id, marker);
      } else {
        marker.setLatLng([pin.lat, pin.lng]);
        marker.setIcon(icon);
      }
      marker.setZIndexOffset(selected ? 1000 : 0);
    }

    for (const [id, marker] of markers) {
      if (!seen.has(id)) {
        marker.remove();
        markers.delete(id);
      }
    }

    if (!didFitRef.current && pins.length > 0) {
      didFitRef.current = true;
      if (pins.length === 1) {
        map.setView([pins[0].lat, pins[0].lng], 13);
      } else {
        map.fitBounds(
          pins.map((p) => [p.lat, p.lng] as [number, number]),
          { padding: [40, 40] },
        );
      }
    }
  }, [ready, pins, selectedPinId]);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;

    if (!draftPoint) {
      draftMarkerRef.current?.remove();
      draftMarkerRef.current = null;
      return;
    }

    const icon = L.divIcon({
      className: "pga-pin",
      html: pinSvg("#3C8DBC", true),
      iconSize: [40, 54],
      iconAnchor: [20, 54],
    });

    if (!draftMarkerRef.current) {
      draftMarkerRef.current = L.marker([draftPoint.lat, draftPoint.lng], {
        icon,
        zIndexOffset: 1200,
        title: "Nueva ubicación",
      }).addTo(map);
    } else {
      draftMarkerRef.current.setLatLng([draftPoint.lat, draftPoint.lng]);
    }
  }, [ready, draftPoint]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !selectedPinId) return;
    const pin = pins.find((p) => p.id === selectedPinId);
    if (pin) map.panTo([pin.lat, pin.lng]);
  }, [ready, selectedPinId, pins]);

  // Acercarse al lugar elegido en el buscador
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !focus) return;
    // Ya no tiene sentido reencuadrar sobre todos los pines.
    didFitRef.current = true;
    map.setView([focus.lat, focus.lng], focus.zoom);
  }, [ready, focus]);

  return <div ref={containerRef} className="h-full w-full" />;
}
