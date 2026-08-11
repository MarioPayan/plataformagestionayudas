/**
 * Catálogo de artículos prioritarios en una emergencia.
 * Se muestra siempre ordenado alfabéticamente (español, sin distinguir tildes).
 */
export type CatalogItem = {
  key: string;
  label: string;
  icon: string;
};

export const OTHER_KEY = "OTRO";

const ITEMS: CatalogItem[] = [
  { key: "agua", label: "Agua potable", icon: "💧" },
  { key: "alimentos_no_perecederos", label: "Alimentos no perecederos", icon: "🥫" },
  { key: "alimento_mascotas", label: "Alimento para mascotas", icon: "🐕" },
  { key: "baterias", label: "Baterías y pilas", icon: "🔋" },
  { key: "botiquin", label: "Botiquín de primeros auxilios", icon: "🩹" },
  { key: "carpas", label: "Carpas y plásticos para refugio", icon: "⛺" },
  { key: "cobijas", label: "Cobijas y frazadas", icon: "🛌" },
  { key: "colchonetas", label: "Colchonetas", icon: "🛏️" },
  { key: "comida_preparada", label: "Comida preparada", icon: "🍲" },
  { key: "formula_infantil", label: "Fórmula infantil y biberones", icon: "🍼" },
  { key: "guantes", label: "Guantes", icon: "🧤" },
  { key: "herramientas", label: "Herramientas (palas, picas, barras)", icon: "🛠️" },
  { key: "jabon", label: "Jabón y desinfectante", icon: "🧴" },
  { key: "kit_aseo", label: "Kit de aseo personal", icon: "🧼" },
  { key: "linternas", label: "Linternas y lámparas", icon: "🔦" },
  { key: "medicamentos", label: "Medicamentos básicos", icon: "💊" },
  { key: "panales", label: "Pañales", icon: "👶" },
  { key: "panos_humedos", label: "Paños húmedos", icon: "🧽" },
  { key: "papel_higienico", label: "Papel higiénico", icon: "🧻" },
  { key: "recipientes_agua", label: "Recipientes para almacenar agua", icon: "🪣" },
  { key: "ropa", label: "Ropa y calzado", icon: "👕" },
  { key: "tapabocas", label: "Tapabocas", icon: "😷" },
  { key: "toallas_higienicas", label: "Toallas higiénicas", icon: "🩺" },
  { key: "velas_fosforos", label: "Velas y fósforos", icon: "🕯️" },
];

export const CATALOG: CatalogItem[] = [...ITEMS].sort((a, b) =>
  a.label.localeCompare(b.label, "es", { sensitivity: "base" }),
);

const BY_KEY = new Map(CATALOG.map((i) => [i.key, i]));

export function getCatalogItem(key: string): CatalogItem | undefined {
  return BY_KEY.get(key);
}

export const UNITS = [
  { key: "UNIDADES", label: "Unidades" },
  { key: "KILOGRAMOS", label: "Kilogramos" },
] as const;

export type UnitKey = (typeof UNITS)[number]["key"];

export function isValidUnit(unit: string): unit is UnitKey {
  return UNITS.some((u) => u.key === unit);
}

/** Normaliza texto libre para poder cruzar "Cuerdas" con "cuerdas ". */
export function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

/**
 * Llave de cruce entre lo solicitado, lo comprometido y lo entregado.
 * Los artículos del catálogo cruzan por su llave; los de texto libre por su
 * nombre normalizado.
 */
export function buildMatchKey(itemKey: string, customName?: string | null): string {
  if (itemKey === OTHER_KEY) {
    return `otro:${normalizeText(customName ?? "")}`;
  }
  return itemKey;
}

/** Etiqueta e ícono para mostrar cualquier artículo (catálogo u "Otro"). */
export function displayItem(itemKey: string, customName?: string | null): CatalogItem {
  const found = getCatalogItem(itemKey);
  if (found) return found;
  return { key: OTHER_KEY, label: customName?.trim() || "Otro artículo", icon: "📦" };
}

export function unitLabel(unit: string): string {
  return UNITS.find((u) => u.key === unit)?.label ?? unit;
}
