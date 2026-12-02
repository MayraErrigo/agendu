import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Las cuentas de administración no usan la app de alumnos: si entran a /app, van al panel.
export default async function SinAdministradoras() {
  const supabase = await createClient();
  const { data: esAdmin } = await supabase.rpc("es_administradora");
  if (esAdmin === true) redirect("/admin");
  return null;
}