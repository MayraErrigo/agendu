import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigirAdmin } from "@/lib/datos/admin";
import NavAdmin from "@/components/admin/NavAdmin";
import { fechaHora } from "@/components/admin/Fecha";
import EstadoReporte from "../EstadoReporte";

export const metadata: Metadata = {
  title: "Reportes · Panel · Agendu",
  robots: { index: false, follow: false },
};

type Reporte = {
  id: string;
  tipo: "falta_materia" | "error";
  plan_id: string | null;
  regional_id: string | null;
  materia_nombre: string | null;
  detalle: string | null;
  estado: "pendiente" | "incorporado" | "descartado";
  creado_en: string;
};

const TIPOS: Record<string, string> = { falta_materia: "Falta una materia", error: "Error en el plan" };

// Reportes de los alumnos sobre los planes de estudio: pendientes o ya resueltos.
export default function ReportesPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-5 py-8">
      <NavAdmin />
      <h1 className="text-[28px] font-bold leading-tight tracking-tight">Reportes</h1>
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Lista({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { supabase } = await exigirAdmin();
  const { ver } = await searchParams;
  const resueltos = ver === "resueltos";

  let consulta = supabase
    .from("reportes")
    .select("id, tipo, plan_id, regional_id, materia_nombre, detalle, estado, creado_en")
    .neq("tipo", "opinion")
    .order("creado_en", { ascending: !resueltos })
    .limit(100);
  consulta = resueltos ? consulta.neq("estado", "pendiente") : consulta.eq("estado", "pendiente");
  const { data, error } = await consulta;
  const reportes = (data ?? []) as Reporte[];

  const clase = (activo: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-semibold ${activo ? "bg-tinta text-white" : "bg-superficie text-suave"}`;

  return (
    <>
      <div className="flex gap-2">
        <Link href="/admin/reportes" className={clase(!resueltos)}>
          Pendientes
        </Link>
        <Link href="/admin/reportes?ver=resueltos" className={clase(resueltos)}>
          Resueltos
        </Link>
      </div>
      {error ? (
        <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
          No pudimos cargar los reportes.
        </p>
      ) : reportes.length === 0 ? (
        <p className="text-suave">{resueltos ? "Todavía no resolviste ninguno." : "No hay reportes pendientes."}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {reportes.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 rounded-2xl bg-superficie p-4 shadow-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold">{TIPOS[r.tipo] ?? r.tipo}</span>
                <span className="text-xs text-suave">{fechaHora(r.creado_en)}</span>
              </div>
              <span className="text-sm text-suave">
                {r.plan_id ?? "Sin plan"}
                {r.regional_id ? ` · ${r.regional_id.toUpperCase()}` : ""}
                {r.materia_nombre ? ` · ${r.materia_nombre}` : ""}
              </span>
              {r.detalle && <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{r.detalle}</p>}
              {resueltos && (
                <span className="text-xs font-semibold text-suave">
                  {r.estado === "incorporado" ? "Incorporado" : "Descartado"}
                </span>
              )}
              <EstadoReporte id={r.id} estado={r.estado} esOpinion={false} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}