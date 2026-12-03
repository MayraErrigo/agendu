import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigirAdmin } from "@/lib/datos/admin";
import NavAdmin from "@/components/admin/NavAdmin";
import { fechaHora } from "@/components/admin/Fecha";
import EstadoReporte from "../EstadoReporte";

export const metadata: Metadata = {
  title: "Opiniones · Panel · Agendu",
  robots: { index: false, follow: false },
};

type Opinion = {
  id: string;
  categoria: string | null;
  plan_id: string | null;
  detalle: string | null;
  estado: "pendiente" | "incorporado" | "descartado";
  creado_en: string;
};

const CATEGORIAS: Record<string, string> = {
  me_gusta: "Me gusta",
  no_entendi: "No se entiende",
  me_falta: "Me falta",
  otra: "Otra",
};

// Opiniones de los alumnos sobre la app: sin leer o ya leídas.
export default function OpinionesPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-5 py-8">
      <NavAdmin />
      <h1 className="text-[28px] font-bold leading-tight tracking-tight">Opiniones</h1>
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Lista({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { supabase } = await exigirAdmin();
  const { ver } = await searchParams;
  const leidas = ver === "leidas";

  let consulta = supabase
    .from("reportes")
    .select("id, categoria, plan_id, detalle, estado, creado_en")
    .eq("tipo", "opinion")
    .order("creado_en", { ascending: false })
    .limit(100);
  consulta = leidas ? consulta.neq("estado", "pendiente") : consulta.eq("estado", "pendiente");
  const { data, error } = await consulta;
  const opiniones = (data ?? []) as Opinion[];

  const clase = (activo: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-semibold ${activo ? "bg-tinta text-white" : "bg-superficie text-suave"}`;

  return (
    <>
      <div className="flex gap-2">
        <Link href="/admin/opiniones" className={clase(!leidas)}>
          Sin leer
        </Link>
        <Link href="/admin/opiniones?ver=leidas" className={clase(leidas)}>
          Leídas
        </Link>
      </div>
      {error ? (
        <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
          No pudimos cargar las opiniones.
        </p>
      ) : opiniones.length === 0 ? (
        <p className="text-suave">{leidas ? "Todavía no leíste ninguna." : "No hay opiniones nuevas."}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {opiniones.map((o) => (
            <li key={o.id} className="flex flex-col gap-2 rounded-2xl bg-superficie p-4 shadow-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold">{CATEGORIAS[o.categoria ?? ""] ?? "Opinión"}</span>
                <span className="text-xs text-suave">{fechaHora(o.creado_en)}</span>
              </div>
              {o.plan_id && <span className="text-sm text-suave">{o.plan_id}</span>}
              {o.detalle && <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{o.detalle}</p>}
              <EstadoReporte id={o.id} estado={o.estado} esOpinion />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}