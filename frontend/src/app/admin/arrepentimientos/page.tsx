import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigirAdmin } from "@/lib/datos/admin";
import { pagosDevolvibles } from "@/lib/datos/arrepentimientos";
import { revisarCobros } from "@/lib/pagos/sincronizar";
import MarcoAdmin from "@/components/admin/MarcoAdmin";
import { fechaHora } from "@/components/admin/Fecha";
import AccionesArrepentimiento from "./AccionesArrepentimiento";

export const metadata: Metadata = {
  title: "Arrepentimientos · Panel · Agendu",
  robots: { index: false, follow: false },
};

type Pedido = {
  id: string;
  codigo: string;
  email: string;
  motivo: string | null;
  usuario_id: string | null;
  estado: "pendiente" | "confirmado" | "devuelto" | "rechazado" | "error" | "atendido";
  creado_en: string;
  confirmado_en: string | null;
  resuelto_en: string | null;
  motivo_rechazo: string | null;
  error_texto: string | null;
};

const ESTADOS: Record<Pedido["estado"], { texto: string; clases: string }> = {
  error: { texto: "Devolución con error", clases: "bg-error-claro text-error" },
  confirmado: { texto: "Para revisar", clases: "bg-arena text-arena-tinta" },
  pendiente: { texto: "Sin confirmar: escribile a su mail", clases: "bg-bloqueo text-bloqueo-tinta" },
  devuelto: { texto: "Devuelto", clases: "bg-acento-claro text-acento-hover" },
  rechazado: { texto: "Rechazado", clases: "bg-bloqueo text-bloqueo-tinta" },
  atendido: { texto: "Cerrado sin devolución", clases: "bg-bloqueo text-bloqueo-tinta" },
};
const ORDEN = { error: 0, confirmado: 1, pendiente: 2, devuelto: 3, rechazado: 3, atendido: 3 };
const DIA = 24 * 3600_000;

// Pedidos de arrepentimiento: revisar, aprobar y devolver, o rechazar.
export default function ArrepentimientosPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  return (
    <MarcoAdmin titulo="Arrepentimientos">
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </MarcoAdmin>
  );
}

async function Lista({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { supabase } = await exigirAdmin();
  const { ver } = await searchParams;
  const resueltos = ver === "resueltos";

  const { data, error } = await supabase
    .from("arrepentimientos")
    .select("id, codigo, email, motivo, usuario_id, estado, creado_en, confirmado_en, resuelto_en, motivo_rechazo, error_texto")
    .in("estado", resueltos ? ["devuelto", "rechazado", "atendido"] : ["error", "confirmado", "pendiente"])
    .order("creado_en", { ascending: !resueltos })
    .limit(100);
  const pedidos = ((data ?? []) as Pedido[]).sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado]);

  // Antes de mostrar los pedidos para revisar, traemos de Mercado Pago los cobros que la base no tenga
  // (por si el aviso del cobro llegó tarde o no llegó). Si Mercado Pago no responde, se avisa en la tarjeta.
  const aRevisar = [
    ...new Set(pedidos.filter((p) => p.estado === "confirmado" || p.estado === "error").map((p) => p.usuario_id)),
  ].filter(Boolean) as string[];
  const sinRevisar = new Map<string, string>(); // alumno → por qué no se pudo revisar
  await Promise.all(
    aRevisar.map(async (u) => {
      const motivo = await revisarCobros(supabase, u);
      if (motivo) sinRevisar.set(u, motivo);
    })
  );

  // Para los controles: el primer pago (sin contar los ya devueltos) de cada alumno y si ya tuvo una devolución antes.
  const usuarios = [...new Set(pedidos.map((p) => p.usuario_id).filter(Boolean))] as string[];
  const [{ data: pagos }, { data: devueltos }] = await Promise.all([
    usuarios.length
      ? supabase
          .from("pagos")
          .select("usuario_id, fecha")
          .in("usuario_id", usuarios)
          .eq("estado", "approved")
          .eq("devuelto", false)
      : Promise.resolve({ data: [] as { usuario_id: string; fecha: string | null }[] }),
    usuarios.length
      ? supabase.from("arrepentimientos").select("id, usuario_id").in("usuario_id", usuarios).eq("estado", "devuelto")
      : Promise.resolve({ data: [] as { id: string; usuario_id: string }[] }),
  ]);
  const primerPago = new Map<string, number>();
  for (const p of pagos ?? []) {
    if (!p.fecha) continue;
    const t = new Date(p.fecha).getTime();
    if (!primerPago.has(p.usuario_id) || t < primerPago.get(p.usuario_id)!) primerPago.set(p.usuario_id, t);
  }

  const clase = (activo: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-semibold ${activo ? "bg-tinta text-white" : "bg-superficie text-suave"}`;

  return (
    <>
      <div className="flex gap-2">
        <Link href="/admin/arrepentimientos" className={clase(!resueltos)}>
          Para revisar
        </Link>
        <Link href="/admin/arrepentimientos?ver=resueltos" className={clase(resueltos)}>
          Resueltos
        </Link>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
          No pudimos cargar los pedidos.
        </p>
      ) : pedidos.length === 0 ? (
        <p className="text-suave">{resueltos ? "Todavía no hay pedidos resueltos." : "No hay pedidos para revisar."}</p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {await Promise.all(
            pedidos.map(async (p) => {
              const estado = ESTADOS[p.estado];
              const devolvibles =
                p.usuario_id && (p.estado === "confirmado" || p.estado === "error")
                  ? await pagosDevolvibles(supabase, p.usuario_id, p.creado_en)
                  : [];
              const monto = devolvibles.reduce((suma, x) => suma + Number(x.monto ?? 0), 0);
              const inicio = p.usuario_id ? primerPago.get(p.usuario_id) : undefined;
              const dias = inicio !== undefined ? Math.floor((new Date(p.creado_en).getTime() - inicio) / DIA) : null;
              const yaDevuelto = (devueltos ?? []).some((d) => d.usuario_id === p.usuario_id && d.id !== p.id);

              return (
                <li key={p.id} className={`flex flex-col gap-3 rounded-2xl bg-superficie p-4 shadow-sm ${p.estado === "error" ? "ring-2 ring-error" : ""}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold">{p.codigo}</span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${estado.clases}`}>{estado.texto}</span>
                  </div>
                  <div className="flex flex-col gap-0.5 text-sm">
                    <span className="break-all">
                      {p.email}
                      {p.usuario_id && (
                        <>
                          {" · "}
                          <Link href={`/admin/usuarios/${p.usuario_id}`} className="font-semibold text-acento hover:underline">
                            Ver ficha →
                          </Link>
                        </>
                      )}
                    </span>
                    <span className="text-suave">Pedido: {fechaHora(p.creado_en)}</span>
                    {p.confirmado_en && <span className="text-suave">Confirmado: {fechaHora(p.confirmado_en)}</span>}
                    {p.resuelto_en && <span className="text-suave">Resuelto: {fechaHora(p.resuelto_en)}</span>}
                  </div>
                  {p.motivo && <p className="whitespace-pre-wrap rounded-xl bg-fondo px-3 py-2 text-sm">«{p.motivo}»</p>}

                  {(p.estado === "confirmado" || p.estado === "error") && (
                    <ul className="flex flex-col gap-1 text-sm">
                      {p.usuario_id && sinRevisar.has(p.usuario_id) && (
                        <li className="flex gap-2 font-semibold text-arena-tinta">
                          <span aria-hidden="true">⚠</span>
                          <span className="flex flex-col gap-1">
                            No pudimos revisar Mercado Pago. Recargá en unos minutos antes de resolverlo.
                            <span className="break-all font-mono text-xs font-normal">{sinRevisar.get(p.usuario_id)}</span>
                          </span>
                        </li>
                      )}
                      <Control ok={dias !== null && dias <= 10}>
                        {dias === null ? "No encontramos pagos sin devolver de esta cuenta" : `Pidió a los ${dias} días del primer pago`}
                      </Control>
                      <Control ok={!yaDevuelto}>{yaDevuelto ? "Ya tuvo una devolución antes" : "Es su primera devolución"}</Control>
                      <Control ok={devolvibles.length > 0}>
                        {devolvibles.length
                          ? `A devolver: $${monto.toLocaleString("es-AR")} (${devolvibles.length} cobro${devolvibles.length === 1 ? "" : "s"})`
                          : "No hay cobros para devolver"}
                      </Control>
                    </ul>
                  )}

                  {p.estado === "error" && p.error_texto && (
                    <p className="whitespace-pre-wrap rounded-xl bg-error-claro px-3 py-2 text-xs text-error">{p.error_texto}</p>
                  )}
                  {p.estado === "rechazado" && p.motivo_rechazo && (
                    <p className="text-sm text-suave">Motivo del rechazo: {p.motivo_rechazo}</p>
                  )}
                  {p.estado === "atendido" && p.motivo_rechazo && <p className="text-sm text-suave">{p.motivo_rechazo}</p>}

                  {(p.estado === "confirmado" || p.estado === "error" || p.estado === "pendiente") && (
                    <AccionesArrepentimiento
                      id={p.id}
                      codigo={p.codigo}
                      monto={monto}
                      puedeDevolver={p.estado !== "pendiente"}
                      reintento={p.estado === "error"}
                    />
                  )}
                </li>
              );
            })
          )}
        </ul>
      )}
    </>
  );
}

function Control({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className={`flex gap-2 ${ok ? "text-acento-hover" : "text-error"}`}>
      <span aria-hidden="true" className="font-bold">
        {ok ? "✓" : "✕"}
      </span>
      <span>{children}</span>
    </li>
  );
}