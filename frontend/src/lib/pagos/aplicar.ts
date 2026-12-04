// Pasa a la base lo que dice Mercado Pago de una suscripción (estado, monto, hasta cuándo está paga).
// La base solo lo acepta con la clave de pagos (AGENDU_CLAVE_PAGOS) y recalcula el plan del alumno.
// Devuelve cuántas suscripciones activas tiene el alumno (si son más de 1, está pagando dos veces).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SuscripcionMP } from "./mercadopago";

export async function aplicarSuscripcion(
  supabase: SupabaseClient,
  s: SuscripcionMP,
  usuarioId?: string | null
): Promise<number> {
  const usuario = usuarioId ?? s.external_reference ?? null;
  const { data, error } = await supabase.rpc("aplicar_suscripcion", {
    p_clave: process.env.AGENDU_CLAVE_PAGOS ?? "",
    p_mp_id: String(s.id),
    p_usuario: usuario,
    p_estado: s.status,
    p_monto: s.auto_recurring?.transaction_amount ?? null,
    p_pago_hasta: s.next_payment_date ?? null,
  });
  if (error) throw new Error(`aplicar_suscripcion: ${error.message}`);
  return Number(data ?? 0);
}