import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { estadoAdmin } from "@/lib/datos/admin";
import CodigoCelular from "./CodigoCelular";

export const metadata: Metadata = {
  title: "Verificación · Agendu",
  robots: { index: false, follow: false },
};

// Segundo paso para entrar al panel: el código de 6 números de la app del celular.
// La primera vez, además, se activa escaneando un código QR.
export default function VerificarPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-6 py-12">
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Contenido />
      </Suspense>
    </main>
  );
}

async function Contenido() {
  const estado = await estadoAdmin();
  if (!estado.usuario) redirect("/admin/entrar");
  if (!estado.esAdmin) notFound();
  if (estado.conCodigo) redirect("/admin");
  return <CodigoCelular />;
}