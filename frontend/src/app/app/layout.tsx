import { Suspense } from "react";
import BarraNavegacion from "@/components/BarraNavegacion";
import SinAdministradoras from "@/components/SinAdministradoras";

// Todo lo que está dentro de /app comparte la navegación:
// barra de abajo en el celular, menú a la izquierda en la compu.
// "contenido-app": en la compu, si está el menú de la izquierda, el contenido se corre a la derecha (globals.css).
// "compacta": en la compu, todo un poco más chico (globals.css).
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <SinAdministradoras />
      </Suspense>
      <div className="contenido-app compacta">{children}</div>
      <Suspense fallback={null}>
        <BarraNavegacion />
      </Suspense>
    </>
  );
}