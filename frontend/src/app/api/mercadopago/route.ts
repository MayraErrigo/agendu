// Avisos de Mercado Pago (webhook). Mercado Pago llama acá cuando cambia una suscripción o hay un cobro.
// 1) Revisamos la firma. 2) No nos creemos el aviso: le preguntamos a Mercado Pago el estado real.
// 3) Lo anotamos en la base con la clave de pagos.
import { createClient } from "@/lib/supabase/server";
import { firmaValida, leerCobro, leerSuscripcion } from "@/lib/pagos/mercadopago";
import { aplicarSuscripcion } from "@/lib/pagos/aplicar";
import { avisarAdministradoras } from "@/lib/avisos";

export async function POST(pedido: Request) {
  const url = new URL(pedido.url);
  const cuerpo = (await pedido.json().catch(() => null)) as { type?: string; data?: { id?: string | number } } | null;
  const tipo = cuerpo?.type ?? url.searchParams.get("type");
  const id = url.searchParams.get("data.id") ?? (cuerpo?.data?.id != null ? String(cuerpo.data.id) : null);

  if (!firmaValida(pedido.headers.get("x-signature"), pedido.headers.get("x-request-id"), id)) {
    return new Response("Firma inválida", { status: 401 });
  }
  if (!tipo || !id) return new Response("OK", { status: 200 });

  try {
    const supabase = await createClient();

    if (tipo === "subscription_preapproval") {
      const suscripcion = await leerSuscripcion(id);
      const activas = await aplicarSuscripcion(supabase, suscripcion);
      if (activas > 1) {
        await avisarAdministradoras(
          "Un alumno tiene dos suscripciones activas",
          `La suscripción ${suscripcion.id} quedó activa y el alumno ya tenía otra. Se le está cobrando dos veces: cancelá una desde Mercado Pago y devolvé lo cobrado de más.`
        );
      }
    } else if (tipo === "subscription_authorized_payment") {
      const cobro = await leerCobro(id);
      const { error } = await supabase.rpc("registrar_pago", {
        p_clave: process.env.AGENDU_CLAVE_PAGOS ?? "",
        p_mp_id: String(cobro.id),
        p_mp_pago_id: cobro.payment?.id != null ? String(cobro.payment.id) : null,
        p_suscripcion: cobro.preapproval_id,
        p_monto: cobro.transaction_amount ?? null,
        p_estado: cobro.payment?.status ?? cobro.status ?? null,
        p_fecha: cobro.debit_date ?? cobro.date_created ?? null,
      });
      if (error) throw new Error(`registrar_pago: ${error.message}`);
      // El cobro mueve la fecha "pago hasta": actualizamos también la suscripción.
      await aplicarSuscripcion(supabase, await leerSuscripcion(cobro.preapproval_id));
    }
    return new Response("OK", { status: 200 });
  } catch (error) {
    // Respondemos con error para que Mercado Pago vuelva a intentar más tarde.
    console.error("webhook mercadopago:", error instanceof Error ? error.message : error);
    return new Response("Error", { status: 500 });
  }
}