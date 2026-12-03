// Fecha y hora en Argentina, cortita: "2/12/2026 20:15".
export function fechaHora(valor: string): string {
  return new Date(valor).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}