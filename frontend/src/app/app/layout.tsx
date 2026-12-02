import { Suspense } from "react";
import BarraNavegacion from "@/components/BarraNavegacion";
import SinAdministradoras from "@/components/SinAdministradoras";

// Todo lo que está dentro de /app comparte la barra de navegación de abajo.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <SinAdministradoras />
      </Suspense>
      {children}
      <Suspense fallback={null}>
        <BarraNavegacion />
      </Suspense>
    </>
  );
}