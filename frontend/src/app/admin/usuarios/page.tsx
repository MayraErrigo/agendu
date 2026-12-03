import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirAdmin } from "@/lib/datos/admin";
import NavAdmin from "@/components/admin/NavAdmin";
import { fechaHora } from "@/components/admin/Fecha";
import CambiarPlan from "./CambiarPlan";

export const metadata: Metadata = {
  title: "Usuarios · Panel · Agendu",
  robots: { index: false, follow: false },
};

type Usuario = {
  id: string;
  email: string;
  nombre: string | null;
  plan: string | null;
  plan_estudio: string | null;
  creado_en: string;
};

// Usuarios: buscar por mail o nombre y cambiar el plan a mano.
export default function UsuariosPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-5 py-8">
      <NavAdmin />
      <h1 className="text-[28px] font-bold leading-tight tracking-tight">Usuarios</h1>
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Lista({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase } = await exigirAdmin();
  const { q } = await searchParams;
  const busqueda = (q ?? "").trim().slice(0, 100);
  const { data, error } = await supabase.rpc("admin_usuarios", { p_busqueda: busqueda || null });
  const usuarios = (data ?? []) as Usuario[];

  return (
    <>
      <form className="flex gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Buscar por mail o nombre
        </label>
        <input
          id="q"
          name="q"
          defaultValue={busqueda}
          placeholder="Buscar por mail o nombre"
          className="h-11 flex-1 rounded-xl border border-linea bg-superficie px-3 text-sm outline-none focus:border-acento focus:ring-2 focus:ring-acento-claro"
        />
        <button type="submit" className="h-11 rounded-xl bg-acento px-4 text-sm font-semibold text-white">
          Buscar
        </button>
      </form>

      {error ? (
        <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
          No pudimos cargar los usuarios.
        </p>
      ) : usuarios.length === 0 ? (
        <p className="text-suave">{busqueda ? "No encontramos a nadie con eso." : "Todavía no hay usuarios."}</p>
      ) : (
        <>
          <p className="text-sm text-suave">
            {busqueda ? `Resultados para «${busqueda}»` : "Los más nuevos"} ({usuarios.length}
            {usuarios.length === 50 ? ", mostramos hasta 50" : ""})
          </p>
          <ul className="flex flex-col gap-2">
            {usuarios.map((u) => (
              <li key={u.id} className="flex flex-col gap-3 rounded-2xl bg-superficie p-4 shadow-sm sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-semibold">{u.nombre || "Sin nombre"}</span>
                  <span className="break-all text-sm text-suave">{u.email}</span>
                  <span className="text-xs text-suave">
                    {u.plan_estudio ?? "Sin carrera"} · desde {fechaHora(u.creado_en)}
                  </span>
                </div>
                <CambiarPlan usuarioId={u.id} plan={u.plan === "completo" ? "completo" : "gratis"} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}