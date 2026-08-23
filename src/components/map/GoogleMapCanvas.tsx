"use client";

import { useEffect, useRef, useState } from "react";
import {
  COLOMBIA_CENTER,
  COLOMBIA_ZOOM,
  pinColor,
  pinDataUrl,
  type MapCanvasProps,
} from "./types";

let loader: Promise<typeof google> | null = null;

function loadGoogleMaps(apiKey: string): Promise<typeof google> {
  if (typeof window !== "undefined" && window.google?.maps) {
    return Promise.resolve(window.google);
  }
  if (loader) return loader;

  loader = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey,
    )}&language=es&region=CO&v=weekly`;
    script.async = true;
    script.onload = () => {
      if (window.google?.maps) resolve(window.google);
      else reject(new Error("Google Maps no quedó disponible"));
    };
    script.onerror = () => {
      loader = null;
      reject(new Error("No se pudo cargar Google Maps"));
    };
    document.head.appendChild(script);
  });

  return loader;
}

export default function GoogleMapCanvas({
  pins,
  selectedPinId,
  onSelectPin,
  draftPoint,
  onPickPoint,
  focus,
  onFailure,
}: MapCanvasProps & { onFailure: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<Map<string, google.maps.Marker>>(new Map());
  const draftMarkerRef = useRef<google.maps.Marker | null>(null);
  const didFitRef = useRef(false);

  // Los callbacks se leen desde refs para no recrear los listeners del mapa.
  const selectRef = useRef(onSelectPin);
  const pickRef = useRef(onPickPoint);
  useEffect(() => {
    selectRef.current = onSelectPin;
    pickRef.current = onPickPoint;
  }, [onSelectPin, onPickPoint]);

  const [ready, setReady] = useState(false);

  useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey || !containerRef.current) return;

    let cancelled = false;

    loadGoogleMaps(apiKey)
      .then((g) => {
        if (cancelled || !containerRef.current) return;
        mapRef.current = new g.maps.Map(containerRef.current, {
          center: COLOMBIA_CENTER,
          zoom: COLOMBIA_ZOOM,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          zoomControl: true,
          gestureHandling: "greedy",
          clickableIcons: false,
        });

        mapRef.current.addListener("click", (event: google.maps.MapMouseEvent) => {
          if (!pickRef.current || !event.latLng) return;
          pickRef.current({ lat: event.latLng.lat(), lng: event.latLng.lng() });
        });

        setReady(true);
      })
      .catch(() => {
        if (!cancelled) onFailure();
      });

    return () => {
      cancelled = true;
    };
  }, [onFailure]);

  // Pines guardados
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !window.google?.maps) return;

    const markers = markersRef.current;
    const seen = new Set<string>();

    for (const pin of pins) {
      seen.add(pin.id);
      const selected = pin.id === selectedPinId;
      const icon = {
        url: pinDataUrl(pinColor(pin), selected),
        scaledSize: new google.maps.Size(selected ? 40 : 30, selected ? 54 : 41),
        anchor: new google.maps.Point(selected ? 20 : 15, selected ? 54 : 41),
      };

      let marker = markers.get(pin.id);
      if (!marker) {
        marker = new google.maps.Marker({
          position: { lat: pin.lat, lng: pin.lng },
          map,
          title: pin.name,
          icon,
        });
        marker.addListener("click", () => selectRef.current(pin));
        markers.set(pin.id, marker);
      } else {
        marker.setPosition({ lat: pin.lat, lng: pin.lng });
        marker.setIcon(icon);
        marker.setTitle(pin.name);
      }
      marker.setZIndex(selected ? 999 : 1);
    }

    for (const [id, marker] of markers) {
      if (!seen.has(id)) {
        marker.setMap(null);
        markers.delete(id);
      }
    }

    if (!didFitRef.current && pins.length > 0) {
      didFitRef.current = true;
      const bounds = new google.maps.LatLngBounds();
      pins.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }));
      if (pins.length === 1) {
        map.setCenter({ lat: pins[0].lat, lng: pins[0].lng });
        map.setZoom(13);
      } else {
        map.fitBounds(bounds, 48);
      }
    }
  }, [ready, pins, selectedPinId]);

  // Punto nuevo marcado por el usuario
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !window.google?.maps) return;

    if (!draftPoint) {
      draftMarkerRef.current?.setMap(null);
      draftMarkerRef.current = null;
      return;
    }

    const icon = {
      url: pinDataUrl("#3C8DBC", true),
      scaledSize: new google.maps.Size(40, 54),
      anchor: new google.maps.Point(20, 54),
    };

    if (!draftMarkerRef.current) {
      draftMarkerRef.current = new google.maps.Marker({
        position: draftPoint,
        map,
        icon,
        zIndex: 1000,
        title: "Nueva ubicación",
      });
    } else {
      draftMarkerRef.current.setPosition(draftPoint);
      draftMarkerRef.current.setMap(map);
    }
  }, [ready, draftPoint]);

  // Centrar al seleccionar un pin desde fuera del mapa
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !selectedPinId) return;
    const pin = pins.find((p) => p.id === selectedPinId);
    if (!pin) return;
    map.panTo({ lat: pin.lat, lng: pin.lng });
  }, [ready, selectedPinId, pins]);

  // Acercarse al lugar elegido en el buscador
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !focus) return;
    // Ya no tiene sentido reencuadrar sobre todos los pines.
    didFitRef.current = true;
    map.panTo({ lat: focus.lat, lng: focus.lng });
    map.setZoom(focus.zoom);
  }, [ready, focus]);

  return <div ref={containerRef} className="h-full w-full" />;
}
