"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { cancelarSuscripcion, devolverPago, leerSuscripcion } from "@/lib/pagos/mercadopago";
import { aplicarSuscripcion } from "@/lib/pagos/aplicar";
import { avisarAdministradoras } from "@/lib/avisos";
import { pagosDevolvibles } from "@/lib/datos/arrepentimientos";
import { sincronizarCobros } from "@/lib/pagos/sincronizar";

// Acciones del panel. La base revisa en cada una que seas administradora con el código del celular
// (si no, no hace nada) y deja anotado quién hizo qué en el registro.

export async function cambiarPlan(usuarioId: string, plan: "gratis" | "completo"): Promise<{ error: string } | null> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_cambiar_plan", { p_usuario: usuarioId, p_plan: plan });
  if (error) return { error: "No pudimos cambiar el plan. Volvé a entrar al panel y probá de nuevo." };
  revalidatePath("/admin", "layout");
  return null;
}

export async function cambiarEstadoReporte(
  id: string,
  estado: "pendiente" | "incorporado" | "descartado"
): Promise<{ error: string } | null> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_estado_reporte", { p_id: id, p_estado: estado });
  if (error) return { error: "No pudimos guardarlo. Volvé a entrar al panel y probá de nuevo." };
  revalidatePath("/admin", "layout");
  return null;
}

// ---------- Arrepentimientos ----------

// Aprobar y devolver: devuelve los cobros en Mercado Pago, pasa al alumno a gratis y avisa por mail.
// Si algo falla, el pedido queda "con error" (no se reintenta solo) y se avisa.
export async function devolverArrepentimiento(id: string): Promise<{ error: string } | null> {
  const supabase = await createClient();
  const { data: esAdmin } = await supabase.rpc("es_admin");
  if (esAdmin !== true) return { error: "Volvé a entrar al panel y probá de nuevo." };

  const { data: pedido } = await supabase
    .from("arrepentimientos")
    .select("id, codigo, usuario_id, estado, creado_en")
    .eq("id", id)
    .maybeSingle();
  if (!pedido || !["confirmado", "error"].includes(pedido.estado)) return { error: "Este pedido ya no se puede devolver." };
  if (!pedido.usuario_id) return { error: "El pedido no tiene una cuenta asociada." };

  // Antes de devolver, traemos de Mercado Pago los cobros que la base todavía no tenga.
  if (!(await sincronizarCobros(supabase, pedido.usuario_id))) {
    return { error: "No pudimos revisar los cobros en Mercado Pago. Probá de nuevo en unos minutos." };
  }
  const pagos = await pagosDevolvibles(supabase, pedido.usuario_id, pedido.creado_en);
  if (pagos.length === 0) {
    return { error: "No hay cobros para devolver. Si no pagó nada, cerralo con «Cerrar sin devolución»." };
  }
  let total = 0;
  const fallas: string[] = [];
  for (const p of pagos) {
    if (!p.mp_pago_id) {
      fallas.push(`El cobro ${p.mp_id} no tiene número de pago.`);
      continue;
    }
    try {
      const devolucion = await devolverPago(p.mp_pago_id, `agendu-arr-${pedido.id}-${p.mp_pago_id}`);
      await supabase.rpc("admin_marcar_pago_devuelto", { p_pago: p.mp_id, p_devolucion: String(devolucion.id) });
      total += Number(p.monto ?? 0);
    } catch (e) {
      fallas.push(e instanceof Error ? e.message : String(e));
    }
  }

  if (fallas.length) {
    const texto = fallas.join("\n");
    await supabase.rpc("admin_resolver_arrepentimiento", { p_id: id, p_estado: "error", p_texto: texto });
    await avisarAdministradoras(
      `Falló la devolución ${pedido.codigo}`,
      `La devolución del pedido ${pedido.codigo} falló.\nMercado Pago respondió:\n${texto}\n\nRevisalo y tocá «Reintentar devolución».`
    );
    revalidatePath("/admin", "layout");
    return { error: "La devolución falló. Quedó marcada en rojo para revisarla." };
  }

  const { error } = await supabase.rpc("admin_resolver_arrepentimiento", { p_id: id, p_estado: "devuelto", p_texto: null });
  if (error) return { error: "Se devolvió el dinero, pero no pudimos cerrar el pedido. Probá de nuevo." };
  await avisarAdministradoras(
    `Devolución hecha ${pedido.codigo}`,
    `Se devolvieron $${total.toLocaleString("es-AR")} del pedido ${pedido.codigo}. El alumno pasó al plan gratis.`
  );
  revalidatePath("/admin", "layout");
  return null;
}

// Confirmar a mano un pedido hecho sin iniciar sesión, después de que el alumno respondió desde su mail.
// Asocia el pedido a la cuenta de ese mail y cancela su suscripción (para que no se le cobre más).
export async function confirmarArrepentimientoAMano(id: string): Promise<{ error: string } | null> {
  const supabase = await createClient();
  const { data: cuenta, error } = await supabase.rpc("admin_confirmar_arrepentimiento", { p_id: id });
  if (error) {
    return {
      error: error.message.includes("sin_cuenta")
        ? "No hay ninguna cuenta de Agendu con el mail de este pedido."
        : "No pudimos confirmarlo. Volvé a entrar al panel y probá de nuevo.",
    };
  }

  const { data: suscripciones } = await supabase
    .from("suscripciones")
    .select("mp_id")
    .eq("usuario_id", cuenta as string)
    .in("estado", ["authorized", "paused", "pending"]);
  try {
    for (const s of suscripciones ?? []) {
      await cancelarSuscripcion(s.mp_id);
      await aplicarSuscripcion(supabase, await leerSuscripcion(s.mp_id), cuenta as string);
    }
  } catch (e) {
    console.error("confirmar a mano, cancelar suscripción:", e instanceof Error ? e.message : e);
    revalidatePath("/admin", "layout");
    return { error: "Quedó confirmado, pero no pudimos cancelar la suscripción en Mercado Pago. Cancelala a mano." };
  }
  revalidatePath("/admin", "layout");
  return null;
}

// Cerrar un pedido sin devolver nada: cuando no hay cobros (ya se le devolvió antes o nunca llegó a pagar).
// La suscripción ya se canceló al confirmar el pedido.
export async function cerrarSinDevolucion(id: string): Promise<{ error: string } | null> {
  const supabase = await createClient();
  const { data: pedido } = await supabase
    .from("arrepentimientos")
    .select("usuario_id, creado_en")
    .eq("id", id)
    .maybeSingle();
  if (!pedido) return { error: "Este pedido ya no existe." };
  if (pedido.usuario_id) {
    // Antes de cerrar, revisamos en Mercado Pago: si hay un cobro, no se cierra, hay que devolverlo.
    if (!(await sincronizarCobros(supabase, pedido.usuario_id))) {
      return { error: "No pudimos revisar los cobros en Mercado Pago. Probá de nuevo en unos minutos." };
    }
    if ((await pagosDevolvibles(supabase, pedido.usuario_id, pedido.creado_en)).length > 0) {
      revalidatePath("/admin", "layout");
      return { error: "Encontramos un cobro para devolver. Recargá la página y usá «Aprobar y devolver»." };
    }
  }
  const { error } = await supabase.rpc("admin_resolver_arrepentimiento", {
    p_id: id,
    p_estado: "atendido",
    p_texto: "Cerrado sin devolución: no había cobros para devolver.",
  });
  if (error) return { error: "No pudimos cerrarlo. Volvé a entrar al panel y probá de nuevo." };
  revalidatePath("/admin", "layout");
  return null;
}

// Rechazar un pedido, con el motivo (por ejemplo, pasaron más de 10 días).
export async function rechazarArrepentimiento(id: string, motivo: string): Promise<{ error: string } | null> {
  const texto = motivo.trim();
  if (texto.length < 5) return { error: "Escribí el motivo del rechazo." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_resolver_arrepentimiento", {
    p_id: id,
    p_estado: "rechazado",
    p_texto: texto.slice(0, 500),
  });
  if (error) return { error: "No pudimos guardarlo. Volvé a entrar al panel y probá de nuevo." };
  revalidatePath("/admin", "layout");
  return null;
}