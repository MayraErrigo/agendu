import { createClient } from "@/lib/supabase/server";
import { periodoDe, planDe, type Plan } from "@/lib/logica/trabas";
import { hoyEnArgentina } from "@/lib/logica/fechas";

export type DatosPlan = { plan: Plan; libres: string[] };

// El plan del alumno y las materias que eligió este cuatrimestre (para el plan gratis).
export async function obtenerPlan(usuarioId: string): Promise<DatosPlan> {
  const supabase = await createClient();
  const [{ data: perfil }, { data: libres }] = await Promise.all([
    supabase.from("perfiles").select("plan").eq("id", usuarioId).maybeSingle(),
    supabase
      .from("materias_libres")
      .select("materia_id")
      .eq("usuario_id", usuarioId)
      .eq("periodo", periodoDe(hoyEnArgentina()))
      .order("creado_en"),
  ]);
  return {
    plan: planDe(perfil?.plan),
    libres: (libres ?? []).map((l) => l.materia_id as string),
  };
}