// Le pregunta a Mercado Pago qué cobró en cada suscripción de un alumno y anota en la base
// los cobros que falten. Sirve por si el aviso del cobro (webhook) llegó tarde o no llegó.
// Usa la misma clave de pagos que el webhook.
import type { SupabaseClient } from "@supabase/supabase-js";
import { buscarCobros } from "./mercadopago";

// Devuelve null si salió bien, o el motivo si algo falló (para mostrarlo en el panel).
export async function revisarCobros(supabase: SupabaseClient, usuarioId: string): Promise<string | null> {
  const { data: suscripciones, error } = await supabase
    .from("suscripciones")
    .select("mp_id")
    .eq("usuario_id", usuarioId);
  if (error) {
    const motivo = `No pudimos leer sus suscripciones en la base: ${error.message}`;
    console.error("sincronizar cobros:", motivo);
    return motivo;
  }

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
        if (errorPago) throw new Error(`No pudimos anotar el cobro ${cobro.id}: ${errorPago.message}`);
      }
    }
    return null;
  } catch (e) {
    const motivo = e instanceof Error ? e.message : String(e);
    console.error("sincronizar cobros:", motivo);
    return motivo;
  }
}

// Lo mismo, pero solo dice si salió bien (true) o no (false).
export async function sincronizarCobros(supabase: SupabaseClient, usuarioId: string): Promise<boolean> {
  return (await revisarCobros(supabase, usuarioId)) === null;
}