import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigirAdmin } from "@/lib/datos/admin";
import MarcoAdmin from "@/components/admin/MarcoAdmin";
import CambiarPlan from "./CambiarPlan";

export const metadata: Metadata = {
  title: "Usuarios · Panel · Agendu",
  robots: { index: false, follow: false },
};

type Situacion = "pagando" | "pausado" | "baja_vigente" | "baja" | "devuelto" | "regalado" | "gratis";

type Usuario = {
  id: string;
  email: string;
  nombre: string | null;
  plan: string;
  carrera: string | null;
  creado_en: string;
  ultimo_ingreso: string | null;
  situacion: Situacion;
  pago_hasta: string | null;
};

const FILTROS = [
  { id: "todos", texto: "Todos" },
  { id: "pagando", texto: "Pagando" },
  { id: "problema", texto: "Pago con problema" },
  { id: "baja", texto: "Dieron de baja" },
  { id: "devuelto", texto: "Se arrepintieron" },
  { id: "gratis", texto: "Gratis" },
] as const;
type Filtro = (typeof FILTROS)[number]["id"];

const POR_PAGINA = 50;
const DIA = 24 * 3600_000;

// "3/12", en hora de Argentina.
function fechaCorta(valor: string | null): string {
  if (!valor) return "?";
  return new Date(valor).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "numeric", month: "numeric" });
}

// "3/12/2026", en hora de Argentina.
function fecha(valor: string): string {
  return new Date(valor).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" });
}

// "hoy", "ayer", "hace 5 días", "hace 3 meses", "nunca".
function hace(valor: string | null): string {
  if (!valor) return "nunca";
  const dias = Math.floor((Date.now() - new Date(valor).getTime()) / DIA);
  if (dias <= 0) return "hoy";
  if (dias === 1) return "ayer";
  if (dias < 60) return `hace ${dias} días`;
  return `hace ${Math.floor(dias / 30)} meses`;
}

// La etiqueta de color y una nota corta para cada situación.
function etiqueta(u: Usuario): { texto: string; nota?: string; clases: string } {
  switch (u.situacion) {
    case "pagando":
      return { texto: "Pagando", nota: `se renueva el ${fechaCorta(u.pago_hasta)}`, clases: "bg-acento-claro text-acento-hover" };
    case "pausado":
      return { texto: "Pago pausado", nota: "Mercado Pago no pudo cobrarle", clases: "bg-error-claro text-error" };
    case "baja_vigente":
      return { texto: "Dio de baja", nota: `completo hasta el ${fechaCorta(u.pago_hasta)}`, clases: "bg-arena text-arena-tinta" };
    case "baja":
      return { texto: "Baja", nota: "ya no paga", clases: "bg-bloqueo text-bloqueo-tinta" };
    case "devuelto":
      return { texto: "Devuelto", nota: "se arrepintió", clases: "bg-bloqueo text-bloqueo-tinta" };
    case "regalado":
      return { texto: "Regalado", nota: "completo dado a mano", clases: "border border-acento text-acento-hover" };
    default:
      return { texto: "Gratis", clases: "border border-linea text-suave" };
  }
}

function Etiqueta({ u }: { u: Usuario }) {
  const e = etiqueta(u);
  return (
    <span className="flex flex-col items-start gap-0.5">
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${e.clases}`}>{e.texto}</span>
      {e.nota && <span className="text-xs text-suave">{e.nota}</span>}
    </span>
  );
}

// Usuarios: buscar, filtrar por situación y abrir la ficha de cada uno (tocando el nombre).
export default function UsuariosPage({ searchParams }: { searchParams: Promise<{ q?: string; ver?: string; ver_hasta?: string }> }) {
  return (
    <MarcoAdmin titulo="Usuarios">
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </MarcoAdmin>
  );
}

async function Lista({ searchParams }: { searchParams: Promise<{ q?: string; ver?: string; ver_hasta?: string }> }) {
  const { supabase } = await exigirAdmin();
  const { q, ver, ver_hasta } = await searchParams;
  const busqueda = (q ?? "").trim().slice(0, 100);
  // "completo" era el filtro viejo: ahora es "pagando".
  const pedido = ver === "completo" ? "pagando" : ver;
  const filtro: Filtro = FILTROS.some((f) => f.id === pedido) ? (pedido as Filtro) : "todos";
  // Cuántos mostrar: 50, y 50 más cada vez que se toca "Ver más".
  const cantidad = Math.max(POR_PAGINA, Math.min(1000, Number.parseInt(ver_hasta ?? "", 10) || POR_PAGINA));

  const { data, error } = await supabase.rpc("admin_usuarios_lista", {
    p_busqueda: busqueda || null,
    p_filtro: filtro,
    p_cantidad: cantidad,
  });
  const lista = (data ?? []) as Usuario[];
  const hayMas = lista.length > cantidad; // la base devuelve uno de más si hay más
  const usuarios = lista.slice(0, cantidad);

  // Arma la dirección conservando la búsqueda y el filtro.
  const direccion = (cambios: { ver?: string; cantidad?: number }) => {
    const p = new URLSearchParams();
    if (busqueda) p.set("q", busqueda);
    const v = cambios.ver ?? filtro;
    if (v !== "todos") p.set("ver", v);
    if (cambios.cantidad) p.set("ver_hasta", String(cambios.cantidad));
    const s = p.toString();
    return `/admin/usuarios${s ? `?${s}` : ""}`;
  };
  const clase = (activo: boolean) =>
    `shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${activo ? "bg-tinta text-white" : "bg-superficie text-suave hover:text-tinta"}`;

  return (
    <>
      <div className="flex flex-col gap-3">
        <form className="flex w-full max-w-xl gap-2" role="search">
          {filtro !== "todos" && <input type="hidden" name="ver" value={filtro} />}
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
        <nav aria-label="Filtrar usuarios" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {FILTROS.map((f) => (
            <Link key={f.id} href={direccion({ ver: f.id })} className={clase(filtro === f.id)} aria-current={filtro === f.id ? "page" : undefined}>
              {f.texto}
            </Link>
          ))}
        </nav>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
          No pudimos cargar los usuarios.
        </p>
      ) : usuarios.length === 0 ? (
        <p className="text-suave">{busqueda || filtro !== "todos" ? "No encontramos a nadie con eso." : "Todavía no hay usuarios."}</p>
      ) : (
        <>
          <p className="text-sm text-suave">
            {busqueda ? `Resultados para «${busqueda}»` : "Los más nuevos primero"} · {usuarios.length}
            {hayMas ? " (hay más)" : ""}
          </p>

          {/* Celular: tarjetas */}
          <ul className="flex flex-col gap-2 md:hidden">
            {usuarios.map((u) => (
              <li key={u.id} className="flex flex-col gap-3 rounded-2xl bg-superficie p-4 shadow-sm">
                <Link href={`/admin/usuarios/${u.id}`} className="flex min-w-0 flex-col gap-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-acento">{u.nombre || "Sin nombre"} →</span>
                    <Etiqueta u={u} />
                  </span>
                  <span className="break-all text-sm text-suave">{u.email}</span>
                  <span className="text-xs text-suave">
                    {u.carrera ?? "Sin carrera"} · alta el {fecha(u.creado_en)} · entró {hace(u.ultimo_ingreso)}
                  </span>
                </Link>
                <CambiarPlan usuarioId={u.id} plan={u.plan === "completo" ? "completo" : "gratis"} sinEtiqueta />
              </li>
            ))}
          </ul>

          {/* Compu: tabla */}
          <div className="hidden overflow-hidden rounded-2xl bg-superficie shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-linea text-xs uppercase tracking-wider text-suave">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Alumno</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Carrera</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Alta</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Último ingreso</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Situación</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Cambiar plan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {usuarios.map((u) => (
                  <tr key={u.id} className="align-top transition hover:bg-fondo">
                    <td className="px-4 py-3">
                      <Link href={`/admin/usuarios/${u.id}`} className="flex flex-col">
                        <span className="font-semibold text-acento hover:underline">{u.nombre || "Sin nombre"}</span>
                        <span className="break-all text-xs text-suave">{u.email}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-suave">{u.carrera ?? "Sin carrera"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-suave">{fecha(u.creado_en)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-suave">{hace(u.ultimo_ingreso)}</td>
                    <td className="px-4 py-3">
                      <Etiqueta u={u} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        <CambiarPlan usuarioId={u.id} plan={u.plan === "completo" ? "completo" : "gratis"} sinEtiqueta />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {hayMas && (
            <Link
              href={direccion({ cantidad: cantidad + POR_PAGINA })}
              scroll={false}
              className="self-center rounded-xl border border-linea bg-superficie px-5 py-2.5 text-sm font-semibold hover:bg-fondo"
            >
              Ver más
            </Link>
          )}
        </>
      )}
    </>
  );
}