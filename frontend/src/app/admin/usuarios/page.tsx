import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirAdmin } from "@/lib/datos/admin";
import MarcoAdmin from "@/components/admin/MarcoAdmin";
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
    <MarcoAdmin titulo="Usuarios">
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </MarcoAdmin>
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
      <form className="flex max-w-xl gap-2" role="search">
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
          {/* Celular: tarjetas */}
          <ul className="flex flex-col gap-2 md:hidden">
            {usuarios.map((u) => (
              <li key={u.id} className="flex flex-col gap-3 rounded-2xl bg-superficie p-4 shadow-sm">
                <div className="flex min-w-0 flex-col gap-0.5">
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

          {/* Compu: tabla */}
          <div className="hidden overflow-hidden rounded-2xl bg-superficie shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-linea text-xs uppercase tracking-wider text-suave">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Nombre</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Mail</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Carrera</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Alta</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Plan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {usuarios.map((u) => (
                  <tr key={u.id} className="align-top">
                    <td className="px-4 py-3 font-semibold">{u.nombre || "Sin nombre"}</td>
                    <td className="break-all px-4 py-3 text-suave">{u.email}</td>
                    <td className="px-4 py-3 text-suave">{u.plan_estudio ?? "Sin carrera"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-suave">{fechaHora(u.creado_en)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        <CambiarPlan usuarioId={u.id} plan={u.plan === "completo" ? "completo" : "gratis"} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}