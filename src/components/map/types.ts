import type { LocationPin } from "@/lib/aggregate";

export type LatLng = { lat: number; lng: number };

/**
 * Orden de "llévame a este lugar". El `nonce` permite repetir el mismo
 * destino: sin él, buscar dos veces el mismo sitio no movería el mapa.
 */
export type MapFocus = { lat: number; lng: number; zoom: number; nonce: number };

export type MapCanvasProps = {
  pins: LocationPin[];
  selectedPinId: string | null;
  onSelectPin: (pin: LocationPin) => void;
  /** Punto nuevo elegido por el usuario (solo flujo "Necesito ayuda"). */
  draftPoint?: LatLng | null;
  /** Si se define, el usuario puede marcar un punto nuevo en el mapa. */
  onPickPoint?: (point: LatLng) => void;
  /** Destino al que debe acercarse el mapa (resultado del buscador). */
  focus?: MapFocus | null;
};

export const COLOMBIA_CENTER: LatLng = { lat: 4.5709, lng: -74.2973 };
export const COLOMBIA_ZOOM = 6;

/**
 * Rojo: falta ayuda · Amarillo: parcial · Verde: completo.
 * Los artículos y el dinero se evalúan por separado (no se pueden sumar
 * unidades con pesos) y el punto solo queda verde si ambos están cubiertos.
 */
export function pinColor(pin: LocationPin): string {
  const ratios: number[] = [];
  if (pin.itemsNeeded > 0) ratios.push(pin.itemsDelivered / pin.itemsNeeded);
  if (pin.moneyNeeded > 0) ratios.push(pin.moneyDelivered / pin.moneyNeeded);

  if (ratios.length === 0) return "#D9443E";
  if (ratios.every((ratio) => ratio >= 1)) return "#3A7D48";
  if (ratios.some((ratio) => ratio > 0)) return "#F2C037";
  return "#D9443E";
}

export function pinSvg(color: string, selected: boolean): string {
  const stroke = selected ? "#183654" : "#ffffff";
  const width = selected ? 3 : 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="46" viewBox="0 0 34 46">
  <path d="M17 1C8.7 1 2 7.7 2 16c0 10.6 13.2 27 14.1 28.1a1.2 1.2 0 0 0 1.8 0C18.8 43 32 26.6 32 16 32 7.7 25.3 1 17 1z" fill="${color}" stroke="${stroke}" stroke-width="${width}"/>
  <circle cx="17" cy="16" r="5.5" fill="#ffffff"/>
</svg>`;
}

export function pinDataUrl(color: string, selected: boolean): string {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(pinSvg(color, selected))}`;
}
