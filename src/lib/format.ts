/**
 * Formatos que usan tanto el servidor como el navegador.
 *
 * Vive aparte de `aggregate.ts` porque ese módulo consulta la base de datos y
 * el almacenamiento: si un componente de cliente lo importara para usar una
 * función de formato, arrastraría todo eso al navegador.
 */
export function formatCop(value: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}
