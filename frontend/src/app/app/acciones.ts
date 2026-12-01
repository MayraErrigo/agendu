"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ESTADOS_PPS, type EstadoPps } from "@/lib/logica/pps";
import { validarMateria } from "@/lib/datos/sesion";
import { mensajeDeLimite } from "@/lib/logica/limites";

// Cambia en qué está el alumno con su Práctica Profesional Supervisada (tarjeta de Inicio).
export async function cambiarEstadoPps(estado: EstadoPps): Promise<{ error: string } | null> {
  if (!ESTADOS_PPS.includes(estado)) {
    return { error: "Ese estado no existe." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Tu sesión se cerró. Volvé a iniciar sesión." };
  }

  const { error } = await supabase.from("perfiles").update({ pps_estado: estado }).eq("id", user.id);
  if (error) {
    return { error: "No pudimos guardarlo. Probá de nuevo." };
  }

  revalidatePath("/app");
  return null;
}

// Elige una de las 2 materias del plan gratis (donde puede usar tareas, parciales y fechas).
// La base pone el cuatrimestre y controla que no sean más de 2.
export async function elegirMateriaLibre(materiaId: string): Promise<{ error: string } | null> {
  const validacion = await validarMateria(materiaId);
  if ("error" in validacion) return { error: validacion.error ?? "No pudimos guardarlo." };
  const { supabase, usuarioId } = validacion;

  const { error } = await supabase.from("materias_libres").insert({ usuario_id: usuarioId, materia_id: materiaId });
  // 23505: ya la había elegido (por ejemplo, tocó dos veces). No es un error.
  if (error && error.code !== "23505") {
    return { error: mensajeDeLimite(error.message) ?? "No pudimos guardarlo. Probá de nuevo." };
  }

  revalidatePath("/app", "layout");
  return null;
}