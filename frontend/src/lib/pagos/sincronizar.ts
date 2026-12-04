// Le pregunta a Mercado Pago qué cobró en cada suscripción de un alumno y anota en la base
// los cobros que falten. Sirve por si el aviso del cobro (webhook) llegó tarde o no llegó.
// Usa la misma clave de pagos que el webhook. Devuelve false si Mercado Pago no respondió.
import type { SupabaseClient } from "@supabase/supabase-js";
import { buscarCobros } from "./mercadopago";

export async function sincronizarCobros(supabase: SupabaseClient, usuarioId: string): Promise<boolean> {
  const { data: suscripciones, error } = await supabase
    .from("suscripciones")
    .select("mp_id")
    .eq("usuario_id", usuarioId);
  if (error) return false;

  try {
    for (const s of suscripciones ?? []) {
      const cobros = await buscarCobros(s.mp_id);
      for (const cobro of cobros) {
        // Solo los que ya tienen un pago hecho (los "programados" todavía no cobraron nada).
        if (cobro.payment?.id == null) continue;
        const { error: errorPago } = await supabase.rpc("registrar_pago", {
          p_clave: process.env.AGENDU_CLAVE_PAGOS ?? "",
          p_mp_id: String(cobro.id),
          p_mp_pago_id: String(cobro.payment.id),
          p_suscripcion: s.mp_id,
          p_monto: cobro.transaction_amount ?? null,
          p_estado: cobro.payment.status ?? cobro.status ?? null,
          p_fecha: cobro.debit_date ?? cobro.date_created ?? null,
        });
        if (errorPago) throw new Error(`registrar_pago: ${errorPago.message}`);
      }
    }
    return true;
  } catch (e) {
    console.error("sincronizar cobros:", e instanceof Error ? e.message : e);
    return false;
  }
}