"use server";

import { randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { cancelarSuscripcion, leerSuscripcion } from "@/lib/pagos/mercadopago";
import { aplicarSuscripcion } from "@/lib/pagos/aplicar";
import { avisarAdministradoras } from "@/lib/avisos";

export type ResultadoArrepentimiento = { error: string } | { codigo: string; confirmarAhora: boolean } | null;

const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin 0/O ni 1/I, para que no se confundan

// Código de trámite, por ejemplo ARR-7K2M9QXA.
function nuevoCodigo(): string {
  const bytes = randomBytes(8);
  return "ARR-" + Array.from(bytes, (b) => LETRAS[b % LETRAS.length]).join("");
}

// Paso 1: guarda el pedido y da el código en el momento (como pide la ley). No hace falta iniciar sesión.
// Para comprobar que es el dueño de la cuenta:
//  - si tiene (o inicia) la sesión con ese mail, confirma él mismo;
//  - si no, las administradoras le escriben a ese mail y lo confirman a mano desde el panel cuando responde.
export async function pedirArrepentimiento(
  _anterior: ResultadoArrepentimiento,
  formulario: FormData
): Promise<ResultadoArrepentimiento> {
  // Campo trampa: las personas no lo ven; si viene completo, es un robot.
  if (String(formulario.get("sitio") ?? "")) return { error: "No pudimos registrar el pedido." };

  const email = String(formulario.get("email") ?? "").trim().toLowerCase();
  const motivo = String(formulario.get("motivo") ?? "").trim();
  if (email.length < 5 || email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Escribí el mail con el que te suscribiste." };
  }
  if (motivo.length > 1000) return { error: "El motivo puede tener hasta 1000 caracteres." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const mismaCuenta = user?.email?.toLowerCase() === email;

  // Si justo se repite un código (casi imposible), se prueba con otro.
  for (let intento = 0; intento < 3; intento++) {
    const codigo = nuevoCodigo();
    const { error } = await supabase.from("arrepentimientos").insert({
      codigo,
      email,
      motivo: motivo || null,
      usuario_id: mismaCuenta ? user!.id : null,
    });
    if (error) {
      if (error.message.includes("duplicate")) continue;
      break;
    }

    return { codigo, confirmarAhora: mismaCuenta };
  }
  return { error: "No pudimos registrar el pedido. Probá de nuevo o escribinos por mail." };
}

// Paso 2: el alumno (con su sesión) confirma el pedido. Se cancela la suscripción y se avisa a las administradoras.
export async function confirmarArrepentimiento(codigo: string): Promise<{ error: string } | { ok: true }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Iniciá sesión con el mail de tu pedido para confirmarlo." };

  const { data: resultado, error } = await supabase.rpc("confirmar_arrepentimiento", { p_codigo: codigo });
  if (error) return { error: "Este pedido no corresponde a tu cuenta. Revisá que hayas entrado con el mismo mail." };
  if (resultado !== "confirmado_ahora") return { ok: true }; // ya estaba confirmado

  // Cancelar la suscripción para que no se le cobre más.
  let cancelacion = "Se canceló la suscripción en Mercado Pago.";
  const { data: suscripciones } = await supabase
    .from("suscripciones")
    .select("mp_id")
    .eq("usuario_id", user.id)
    .in("estado", ["authorized", "paused", "pending"]);
  try {
    for (const s of suscripciones ?? []) {
      await cancelarSuscripcion(s.mp_id);
      await aplicarSuscripcion(supabase, await leerSuscripcion(s.mp_id), user.id);
    }
  } catch (e) {
    console.error("arrepentimiento, cancelar suscripción:", e instanceof Error ? e.message : e);
    cancelacion = "ATENCIÓN: no se pudo cancelar la suscripción en Mercado Pago. Cancelala a mano.";
  }

  await avisarAdministradoras(
    `Nuevo arrepentimiento ${codigo.toUpperCase()}`,
    `Un alumno confirmó un pedido de arrepentimiento (${codigo.toUpperCase()}).\n${cancelacion}\nEntrá al panel para aprobar o rechazar la devolución.`
  );
  return { ok: true };
}