import type { createClient } from "@/lib/supabase/server";

// Los cobros que se devuelven: los aprobados y no devueltos, hechos dentro de los 10 días anteriores al pedido.
export type PagoDevolvible = { mp_id: string; mp_pago_id: string | null; monto: number | null; fecha: string | null };

export async function pagosDevolvibles(
  supabase: Awaited<ReturnType<typeof createClient>>,
  usuarioId: string,
  pedidoCreado: string
): Promise<PagoDevolvible[]> {
  const desde = new Date(new Date(pedidoCreado).getTime() - 10 * 24 * 3600_000).toISOString();
  const { data } = await supabase
    .from("pagos")
    .select("mp_id, mp_pago_id, monto, fecha")
    .eq("usuario_id", usuarioId)
    .eq("estado", "approved")
    .eq("devuelto", false)
    .or(`fecha.gte.${desde},fecha.is.null`);
  return (data ?? []) as PagoDevolvible[];
}