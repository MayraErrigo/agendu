// ¿Los pagos están prendidos para este alumno?
// PAGOS_MODO (en Vercel): "apagado" (nadie), "prueba" (solo las cuentas de PAGOS_CUENTAS_PRUEBA) o "activo" (todos).
export function pagosHabilitadosPara(email: string | null | undefined): boolean {
  const modo = process.env.PAGOS_MODO ?? "apagado";
  if (modo === "activo") return true;
  if (modo !== "prueba" || !email) return false;
  const cuentas = (process.env.PAGOS_CUENTAS_PRUEBA ?? "")
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
  return cuentas.includes(email.toLowerCase());
}