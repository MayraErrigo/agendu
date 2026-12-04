"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/Logo";

const SECCIONES = [
  { href: "/admin", texto: "Resumen" },
  { href: "/admin/usuarios", texto: "Usuarios" },
  { href: "/admin/reportes", texto: "Reportes" },
  { href: "/admin/opiniones", texto: "Opiniones" },
  { href: "/admin/arrepentimientos", texto: "Arrepentimientos" },
  { href: "/admin/registro", texto: "Registro" },
];

// El menú del panel. En el celular va arriba, como una fila de botones;
// en la compu, a la izquierda, fijo, con las secciones una abajo de la otra.
export default function NavAdmin() {
  return <MenuAdmin actual={usePathname()} />;
}

// El menú en sí. "actual" es la dirección de la pantalla abierta (vacía mientras carga: ninguna sección marcada).
export function MenuAdmin({ actual }: { actual: string }) {
  return (
    <aside className="border-b border-linea bg-superficie lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between gap-3 px-5 pt-5 lg:block lg:px-6 lg:pt-8">
        <div className="flex items-center gap-2">
          <Logo tamano={28} />
          <span className="font-bold">Panel</span>
        </div>
        <form action="/auth/salir" method="post" className="lg:hidden">
          <button type="submit" className="text-sm font-semibold text-error hover:underline">
            Cerrar sesión
          </button>
        </form>
      </div>
      <nav aria-label="Panel" className="flex gap-1 overflow-x-auto px-4 py-3 lg:flex-1 lg:flex-col lg:px-4 lg:py-6">
        {SECCIONES.map((s) => {
          // "Usuarios" queda marcado también dentro de la ficha de un alumno (/admin/usuarios/…).
          const activa = s.href === "/admin" ? actual === s.href : actual === s.href || actual.startsWith(`${s.href}/`);
          return (
            <Link
              key={s.href}
              href={s.href}
              aria-current={activa ? "page" : undefined}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold transition lg:rounded-xl lg:px-4 lg:py-2.5 ${
                activa ? "bg-acento text-white" : "text-suave hover:bg-fondo hover:text-tinta"
              }`}
            >
              {s.texto}
            </Link>
          );
        })}
      </nav>
      <form action="/auth/salir" method="post" className="hidden px-6 pb-8 lg:block">
        <button type="submit" className="text-sm font-semibold text-error hover:underline">
          Cerrar sesión
        </button>
      </form>
    </aside>
  );
}