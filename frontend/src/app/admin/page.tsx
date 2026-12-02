import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirAdmin } from "@/lib/datos/admin";

export const metadata: Metadata = {
  title: "Panel · Agendu",
  robots: { index: false, follow: false },
};

// Portada del panel de administración. Por ahora, el resumen; las secciones vienen en el paso 3.
export default function PanelPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 px-5 py-12">
      <h1 className="text-[28px] font-bold leading-tight tracking-tight">Panel de administración</h1>
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Resumen />
      </Suspense>
      <form action="/auth/salir" method="post">
        <button type="submit" className="h-12 rounded-2xl border border-linea bg-superficie px-5 font-semibold text-error">
          Cerrar sesión
        </button>
      </form>
    </main>
  );
}

async function Resumen() {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase.rpc("admin_resumen");
  if (error || !data) {
    return (
      <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
        No pudimos cargar el resumen.
      </p>
    );
  }
  const r = data as Record<string, number>;
  const datos = [
    { titulo: "Usuarios", valor: r.usuarios },
    { titulo: "Nuevos (7 días)", valor: r.nuevos_7_dias },
    { titulo: "Plan completo", valor: r.plan_completo },
    { titulo: "Reportes pendientes", valor: r.reportes },
    { titulo: "Opiniones sin leer", valor: r.opiniones },
    { titulo: "Arrepentimientos", valor: r.arrepentimientos },
  ];
  return (
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {datos.map((d) => (
        <div key={d.titulo} className="flex flex-col gap-1 rounded-2xl bg-superficie p-4 shadow-sm">
          <span className="text-sm text-suave">{d.titulo}</span>
          <span className="text-2xl font-bold">{d.valor}</span>
        </div>
      ))}
    </section>
  );
}