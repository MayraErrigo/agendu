"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { cancelarSuscripcion, leerSuscripcion } from "@/lib/pagos/mercadopago";
import { aplicarSuscripcion } from "@/lib/pagos/aplicar";

export type EstadoGuardado = { error?: string; ok?: boolean } | null;

// Cambia el nombre con el que la app saluda al alumno.
export async function guardarNombre(_anterior: EstadoGuardado, formulario: FormData): Promise<EstadoGuardado> {
  const nombre = String(formulario.get("nombre") ?? "").trim();
  if (nombre.length < 2 || nombre.length > 60) {
    return { error: "El nombre tiene que tener entre 2 y 60 caracteres." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión se cerró. Volvé a iniciar sesión." };

  const { error } = await supabase.from("perfiles").update({ nombre }).eq("id", user.id);
  if (error) return { error: "No pudimos guardar tu nombre. Probá de nuevo." };

  revalidatePath("/app", "layout");
  return { ok: true };
}

// Borra la cuenta del alumno y todo lo suyo. Es su decisión: no pasa por nosotras.
// Antes confirma que es el dueño: con su contraseña, o (si entra con Google) habiendo vuelto a entrar con Google
// hace menos de 5 minutos. Si paga, primero cancela la suscripción. Después borra sus archivos,
// y la base borra la cuenta y, en cadena, todo lo que cargó.
const MINUTOS_GOOGLE = 5;

export async function borrarMiCuenta(contrasena?: string): Promise<{ error: string } | void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) return { error: "Tu sesión se cerró. Volvé a iniciar sesión." };

  // 1. ¿Es el dueño?
  const conContrasena = user.identities?.some((i) => i.provider === "email") ?? false;
  if (conContrasena) {
    if (!contrasena) return { error: "Escribí tu contraseña para confirmar." };
    const { error } = await supabase.auth.signInWithPassword({ email: user.email, password: contrasena });
    if (error) {
      return {
        error: error.message.toLowerCase().includes("rate limit")
          ? "Hiciste muchos intentos seguidos. Esperá unos minutos y probá de nuevo."
          : "La contraseña no es correcta.",
      };
    }
  } else {
    const ultimoIngreso = user.last_sign_in_at ? new Date(user.last_sign_in_at).getTime() : 0;
    if (Date.now() - ultimoIngreso > MINUTOS_GOOGLE * 60_000) {
      return { error: "Para confirmar, volvé a entrar con Google." };
    }
  }

  // 2. Si paga el plan completo, primero se cancela la suscripción (si no, Mercado Pago le seguiría cobrando).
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
  } catch (error) {
    console.error("borrar cuenta, cancelar suscripción:", error instanceof Error ? error.message : error);
    return { error: "No pudimos cancelar tu suscripción en Mercado Pago, así que no borramos nada. Probá de nuevo en unos minutos." };
  }

  // 3. Sus archivos: están en carpetas "usuario/materia/archivo".
  const almacen = supabase.storage.from("archivos");
  const { data: materias, error: errorLista } = await almacen.list(user.id, { limit: 1000 });
  if (errorLista) return { error: "No pudimos borrar tus archivos. Probá de nuevo." };
  for (const carpeta of materias ?? []) {
    const { data: archivos } = await almacen.list(`${user.id}/${carpeta.name}`, { limit: 1000 });
    const rutas = (archivos ?? []).map((a) => `${user.id}/${carpeta.name}/${a.name}`);
    for (let i = 0; i < rutas.length; i += 100) {
      const { error } = await almacen.remove(rutas.slice(i, i + 100));
      if (error) return { error: "No pudimos borrar tus archivos. Probá de nuevo." };
    }
  }

  // 4. La cuenta y todo lo demás.
  const { error } = await supabase.rpc("borrar_mi_cuenta");
  if (error) {
    console.error("borrar_mi_cuenta:", error.message);
    return { error: "No pudimos borrar tu cuenta. Probá de nuevo en unos minutos." };
  }

  await supabase.auth.signOut();
  redirect("/cuenta-borrada");
}