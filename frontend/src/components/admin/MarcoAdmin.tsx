import { Suspense } from "react";
import NavAdmin, { MenuAdmin } from "./NavAdmin";

// La estructura de cada pantalla del panel: menú (arriba en el celu, a la izquierda en la compu) y contenido.
// "compacta" hace que en la compu todo se vea un poco más chico (ver globals.css).
export default function MarcoAdmin({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="compacta min-h-dvh lg:flex">
      {/* El menú lee la dirección actual; mientras tanto se muestra sin ninguna sección marcada. */}
      <Suspense fallback={<MenuAdmin actual="" />}>
        <NavAdmin />
      </Suspense>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-5 py-6 lg:px-10 lg:py-10">
        <h1 className="text-[28px] font-bold leading-tight tracking-tight">{titulo}</h1>
        {children}
      </main>
    </div>
  );
}