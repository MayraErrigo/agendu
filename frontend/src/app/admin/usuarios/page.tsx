import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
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
  suscripcion_estado: string | null;
  suscripcion_desde: string | null;
  pago_hasta: string | null;
};

// "3/12/2026", en hora de Argentina.
function fecha(valor: string | null): string {
  if (!valor) return "?";
  return new Date(valor).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" });
}

// Una línea con la situación de la suscripción.
function situacion(u: Usuario): string | null {
  const vigente = u.pago_hasta ? new Date(u.pago_hasta).getTime() > Date.now() : false;
  if (u.suscripcion_estado === "authorized") {
    return `Suscripto desde el ${fecha(u.suscripcion_desde)} · se renueva el ${fecha(u.pago_hasta)}`;
  }
  if (u.suscripcion_estado === "paused") return `Suscripción pausada (problema con el pago) · pago hasta el ${fecha(u.pago_hasta)}`;
  if (u.suscripcion_estado === "cancelled") {
    return vigente
      ? `Se suscribió el ${fecha(u.suscripcion_desde)} · dio de baja, completo hasta el ${fecha(u.pago_hasta)}`
      : `Se suscribió el ${fecha(u.suscripcion_desde)} · dio de baja (venció el ${fecha(u.pago_hasta)})`;
  }
  if (u.plan === "completo") return "Plan completo dado a mano (sin suscripción)";
  return null;
}

// Usuarios: buscar por mail o nombre, ver su suscripción y cambiar el plan a mano.
// Tocando el nombre se abre la ficha del alumno.
export default function UsuariosPage({ searchParams }: { searchParams: Promise<{ q?: string; ver?: string }> }) {
  return (
    <MarcoAdmin titulo="Usuarios">
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </MarcoAdmin>
  );
}

async function Lista({ searchParams }: { searchParams: Promise<{ q?: string; ver?: string }> }) {
  const { supabase } = await exigirAdmin();
  const { q, ver } = await searchParams;
  const busqueda = (q ?? "").trim().slice(0, 100);
  const soloCompleto = ver === "completo";
  const { data, error } = await supabase.rpc("admin_usuarios", {
    p_busqueda: busqueda || null,
    p_solo_completo: soloCompleto,
  });
  const usuarios = (data ?? []) as Usuario[];

  const clase = (activo: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-semibold ${activo ? "bg-tinta text-white" : "bg-superficie text-suave"}`;
  const conBusqueda = busqueda ? `q=${encodeURIComponent(busqueda)}` : "";

  return (
    <>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex gap-2">
          <Link href={`/admin/usuarios${conBusqueda ? `?${conBusqueda}` : ""}`} className={clase(!soloCompleto)}>
            Todos
          </Link>
          <Link href={`/admin/usuarios?ver=completo${conBusqueda ? `&${conBusqueda}` : ""}`} className={clase(soloCompleto)}>
            Plan completo
          </Link>
        </div>
        <form className="flex w-full max-w-xl gap-2" role="search">
          {soloCompleto && <input type="hidden" name="ver" value="completo" />}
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
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
          No pudimos cargar los usuarios.
        </p>
      ) : usuarios.length === 0 ? (
        <p className="text-suave">{busqueda || soloCompleto ? "No encontramos a nadie con eso." : "Todavía no hay usuarios."}</p>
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
                  <Link href={`/admin/usuarios/${u.id}`} className="font-semibold text-acento hover:underline">
                    {u.nombre || "Sin nombre"} →
                  </Link>
                  <span className="break-all text-sm text-suave">{u.email}</span>
                  <span className="text-xs text-suave">
                    {u.plan_estudio ?? "Sin carrera"} · alta el {fecha(u.creado_en)}
                  </span>
                  {situacion(u) && <span className="text-xs font-semibold text-acento-hover">{situacion(u)}</span>}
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
                  <th scope="col" className="px-4 py-3 font-semibold">Suscripción</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Plan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {usuarios.map((u) => (
                  <tr key={u.id} className="align-top">
                    <td className="px-4 py-3 font-semibold">
                      <Link href={`/admin/usuarios/${u.id}`} className="text-acento hover:underline">
                        {u.nombre || "Sin nombre"}
                      </Link>
                    </td>
                    <td className="break-all px-4 py-3 text-suave">{u.email}</td>
                    <td className="px-4 py-3 text-suave">{u.plan_estudio ?? "Sin carrera"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-suave">{fechaHora(u.creado_en)}</td>
                    <td className="px-4 py-3 text-suave">{situacion(u) ?? "—"}</td>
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