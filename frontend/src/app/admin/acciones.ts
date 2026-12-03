"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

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