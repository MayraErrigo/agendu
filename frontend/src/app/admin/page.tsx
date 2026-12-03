import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigirAdmin } from "@/lib/datos/admin";
import MarcoAdmin from "@/components/admin/MarcoAdmin";

export const metadata: Metadata = {
  title: "Panel · Agendu",
  robots: { index: false, follow: false },
};

// Portada del panel de administración: el resumen.
export default function PanelPage() {
  return (
    <MarcoAdmin titulo="Resumen">
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Resumen />
      </Suspense>
    </MarcoAdmin>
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
    { titulo: "Usuarios", valor: r.usuarios, href: "/admin/usuarios" },
    { titulo: "Nuevos (7 días)", valor: r.nuevos_7_dias, href: "/admin/usuarios" },
    { titulo: "Plan completo", valor: r.plan_completo, href: "/admin/usuarios" },
    { titulo: "Reportes pendientes", valor: r.reportes, href: "/admin/reportes" },
    { titulo: "Opiniones sin leer", valor: r.opiniones, href: "/admin/opiniones" },
    { titulo: "Arrepentimientos para revisar", valor: r.arrepentimientos, href: "/admin/arrepentimientos" },
  ];
  const errores = r.devoluciones_error ?? 0;
  return (
    <>
    {errores > 0 && (
      <Link
        href="/admin/arrepentimientos"
        role="alert"
        className="rounded-2xl bg-error px-5 py-4 font-semibold text-white shadow-sm"
      >
        {errores === 1 ? "1 devolución con error" : `${errores} devoluciones con error`}: entrá para revisarlas →
      </Link>
    )}
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {datos.map((d) => {
        const contenido = (
          <>
            <span className="text-sm text-suave">{d.titulo}</span>
            <span className="text-2xl font-bold">{d.valor}</span>
          </>
        );
        return d.href ? (
          <Link
            key={d.titulo}
            href={d.href}
            className="flex flex-col gap-1 rounded-2xl bg-superficie p-4 shadow-sm transition hover:ring-2 hover:ring-acento-claro"
          >
            {contenido}
          </Link>
        ) : (
          <div key={d.titulo} className="flex flex-col gap-1 rounded-2xl bg-superficie p-4 shadow-sm">
            {contenido}
          </div>
        );
      })}
    </section>
    </>
  );
}