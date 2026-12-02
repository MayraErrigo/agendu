import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// ¿Quién está entrando al panel? Devuelve la sesión y si ya puso el código del celular.
// La seguridad de verdad la pone la base (es_admin() pide administradora + código);
// esto solo decide qué pantalla mostrar.
export async function estadoAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, usuario: null, esAdmin: false, conCodigo: false } as const;

  const [{ data: esAdmin }, { data: nivel }] = await Promise.all([
    supabase.rpc("es_administradora"),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  return {
    supabase,
    usuario: user,
    esAdmin: esAdmin === true,
    conCodigo: nivel?.currentLevel === "aal2",
  } as const;
}

// Para las pantallas del panel: si no es administradora con el código puesto, la saca.
// A quien no es administradora le mostramos "no existe" (no le contamos que hay un panel).
export async function exigirAdmin() {
  const estado = await estadoAdmin();
  if (!estado.usuario) redirect("/admin/entrar");
  if (!estado.esAdmin) notFound();
  if (!estado.conCodigo) redirect("/admin/verificar");
  return { supabase: estado.supabase, usuario: estado.usuario };
}