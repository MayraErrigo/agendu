"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { cancelarSuscripcion, crearSuscripcion, cuentaDelToken, leerSuscripcion } from "@/lib/pagos/mercadopago";
import { aplicarSuscripcion } from "@/lib/pagos/aplicar";
import { pagosHabilitadosPara } from "@/lib/pagos/modo";

const SITIO = process.env.SITIO_URL ?? "https://agendu.vercel.app";

// Suscribirse al plan completo: crea la suscripción en Mercado Pago y devuelve la dirección donde paga.
export async function suscribirme(emailMP: string): Promise<{ error: string } | { url: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión se cerró. Volvé a iniciar sesión." };
  if (!pagosHabilitadosPara(user.email)) return { error: "Todavía no se puede suscribir desde acá." };

  const email = emailMP.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return { error: "Escribí el mail de tu cuenta de Mercado Pago." };
  }

  // ¿Ya tiene una suscripción activa?
  const { data: activa } = await supabase
    .from("suscripciones")
    .select("mp_id")
    .eq("usuario_id", user.id)
    .eq("estado", "authorized")
    .limit(1)
    .maybeSingle();
  if (activa) return { error: "Ya tenés una suscripción activa." };

  // Si quedó alguna suscripción a medio pagar (por ejemplo, abrió el pago dos veces), se cancela,
  // así nunca puede terminar pagando dos.
  const { data: pendientes } = await supabase
    .from("suscripciones")
    .select("mp_id")
    .eq("usuario_id", user.id)
    .eq("estado", "pending");
  try {
    for (const p of pendientes ?? []) {
      await cancelarSuscripcion(p.mp_id);
      await aplicarSuscripcion(supabase, await leerSuscripcion(p.mp_id), user.id);
    }
  } catch (error) {
    console.error("suscribirme, cancelar pendientes:", error instanceof Error ? error.message : error);
    return { error: "No pudimos conectar con Mercado Pago. Probá de nuevo en unos minutos." };
  }

  const { data: precio } = await supabase.from("precios").select("precio_ars").eq("id", "mensual").maybeSingle();
  // En modo prueba se cobra un monto chico (PAGOS_MONTO_PRUEBA en Vercel), solo a las cuentas de prueba.
  const montoPrueba = Number(process.env.PAGOS_MONTO_PRUEBA);
  const monto = process.env.PAGOS_MODO === "prueba" && montoPrueba > 0 ? montoPrueba : Number(precio?.precio_ars);
  if (!monto) return { error: "No pudimos leer el precio. Probá de nuevo." };

  try {
    const nueva = await crearSuscripcion({
      usuarioId: user.id,
      emailMP: email,
      monto,
      volverA: `${SITIO}/app/planes/gracias`,
    });
    // Solo mandamos al alumno a una página de Mercado Pago.
    if (!nueva.init_point || !/^https:\/\/([a-z0-9-]+\.)*mercadopago\.com(\.ar)?\//.test(nueva.init_point)) {
      throw new Error("Mercado Pago no devolvió una dirección de pago válida.");
    }
    await aplicarSuscripcion(supabase, nueva, user.id); // queda anotada como "pending"
    return { url: nueva.init_point };
  } catch (error) {
    console.error("suscribirme:", error instanceof Error ? error.message : error);
    console.error("suscribirme, diagnóstico:", await cuentaDelToken(), "· mail del comprador termina en", email.slice(email.indexOf("@")));
    return { error: "No pudimos conectar con Mercado Pago. Probá de nuevo en unos minutos." };
  }
}

// Dar de baja: cancela la suscripción en Mercado Pago. Sigue con el plan completo hasta la fecha pagada.
export async function darDeBaja(): Promise<{ error: string } | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión se cerró. Volvé a iniciar sesión." };

  const { data: suscripciones } = await supabase
    .from("suscripciones")
    .select("mp_id")
    .eq("usuario_id", user.id)
    .in("estado", ["authorized", "paused", "pending"]);
  if (!suscripciones?.length) return { error: "No tenés ninguna suscripción activa." };

  try {
    for (const s of suscripciones) {
      await cancelarSuscripcion(s.mp_id);
      await aplicarSuscripcion(supabase, await leerSuscripcion(s.mp_id), user.id);
    }
  } catch (error) {
    console.error("darDeBaja:", error instanceof Error ? error.message : error);
    return { error: "No pudimos dar de baja tu suscripción. Probá de nuevo en unos minutos." };
  }
  revalidatePath("/app", "layout");
  return null;
}