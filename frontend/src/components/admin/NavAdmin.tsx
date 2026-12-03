"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const SECCIONES = [
  { href: "/admin", texto: "Resumen" },
  { href: "/admin/usuarios", texto: "Usuarios" },
  { href: "/admin/reportes", texto: "Reportes" },
  { href: "/admin/opiniones", texto: "Opiniones" },
  { href: "/admin/registro", texto: "Registro" },
];

// La barra de arriba del panel: secciones y cerrar sesión.
export default function NavAdmin() {
  const actual = usePathname();
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-linea pb-4">
      <nav aria-label="Panel" className="flex flex-wrap gap-1">
        {SECCIONES.map((s) => {
          const activa = actual === s.href;
          return (
            <Link
              key={s.href}
              href={s.href}
              aria-current={activa ? "page" : undefined}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${
                activa ? "bg-acento text-white" : "text-suave hover:bg-superficie"
              }`}
            >
              {s.texto}
            </Link>
          );
        })}
      </nav>
      <form action="/auth/salir" method="post">
        <button type="submit" className="text-sm font-semibold text-error hover:underline">
          Cerrar sesión
        </button>
      </form>
    </header>
  );
}