import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirAdmin } from "@/lib/datos/admin";
import MarcoAdmin from "@/components/admin/MarcoAdmin";
import { fechaHora } from "@/components/admin/Fecha";

export const metadata: Metadata = {
  title: "Registro · Panel · Agendu",
  robots: { index: false, follow: false },
};

type Entrada = {
  id: number;
  admin_id: string | null;
  accion: string;
  detalle: Record<string, unknown> | null;
  creado_en: string;
};

// Registro: las últimas 100 cosas que se hicieron desde el panel. Solo para mirar.
export default function RegistroPage() {
  return (
    <MarcoAdmin titulo="Registro">
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Lista />
      </Suspense>
    </MarcoAdmin>
  );
}

function describir(e: Entrada): string {
  const d = e.detalle ?? {};
  if (e.accion === "cambiar_plan") return `cambió un plan de ${String(d.antes ?? "?")} a ${String(d.despues ?? "?")}`;
  if (e.accion === "estado_reporte") return `marcó un reporte u opinión como ${String(d.estado ?? "?")}`;
  if (e.accion === "confirmar_arrepentimiento") return `confirmó a mano el arrepentimiento ${String(d.codigo ?? "")}`;
  if (e.accion === "devolucion") return `devolvió un cobro en Mercado Pago`;
  if (e.accion === "arrepentimiento" && d.estado === "atendido") return `cerró sin devolución el arrepentimiento ${String(d.codigo ?? "")}`;
  if (e.accion === "arrepentimiento") return `marcó el arrepentimiento ${String(d.codigo ?? "")} como ${String(d.estado ?? "?")}`;
  return e.accion;
}

async function Lista() {
  const { supabase, usuario } = await exigirAdmin();
  const { data, error } = await supabase
    .from("registro_admin")
    .select("id, admin_id, accion, detalle, creado_en")
    .order("creado_en", { ascending: false })
    .limit(100);
  const entradas = (data ?? []) as Entrada[];

  if (error) {
    return (
      <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
        No pudimos cargar el registro.
      </p>
    );
  }
  if (entradas.length === 0) return <p className="text-suave">Todavía no se hizo nada desde el panel.</p>;

  return (
    <ul className="flex flex-col divide-y divide-linea rounded-2xl bg-superficie shadow-sm">
      {entradas.map((e) => (
        <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
          <span className="text-[15px]">
            <strong>{e.admin_id === usuario.id ? "Vos" : "Otra administradora"}</strong> {describir(e)}
          </span>
          <span className="text-xs text-suave">{fechaHora(e.creado_en)}</span>
        </li>
      ))}
    </ul>
  );
}