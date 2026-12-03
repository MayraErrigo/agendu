import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import { createClient } from "@/lib/supabase/server";
import BotonConfirmar from "./BotonConfirmar";

export const metadata: Metadata = {
  title: "Confirmar arrepentimiento · Agendu",
  robots: { index: false, follow: false },
};

// Último paso del arrepentimiento: el alumno, con su sesión, confirma que quiere cancelar.
export default function ConfirmarPage({
  searchParams,
}: {
  searchParams: Promise<{ codigo?: string }>;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-6 pb-16 pt-12">
      <Link href="/" aria-label="Ir a Agendu">
        <Logo tamano={40} conNombre />
      </Link>
      <h1 className="text-[28px] font-bold leading-tight tracking-tight">Confirmar arrepentimiento</h1>
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Contenido({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  const { codigo = "" } = await searchParams;
  const codigoLimpio = codigo.toUpperCase();
  if (!/^ARR-[A-Z0-9]{8}$/.test(codigoLimpio)) {
    return <p className="text-suave">Falta el código del pedido. Volvé a pedir el arrepentimiento.</p>;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <>
        <p className="rounded-2xl bg-arena px-4 py-3 text-sm text-arena-tinta">
          Para confirmar, iniciá sesión con el mail de tu pedido. Tu código es{" "}
          <strong className="font-mono">{codigoLimpio}</strong>.
        </p>
        <Link
          href={`/login?volver=${encodeURIComponent(`/arrepentimiento/confirmar?codigo=${codigoLimpio}`)}`}
          className="flex h-14 items-center justify-center rounded-2xl bg-acento font-semibold text-white"
        >
          Iniciar sesión
        </Link>
      </>
    );
  }

  return (
    <>
      <p>
        Vamos a <strong>cancelar tu suscripción</strong> (no se te cobra más) y a <strong>devolverte lo que pagaste</strong>.
        Pasás al plan gratis sin perder nada de lo que cargaste.
      </p>
      <p className="text-sm text-suave">
        Código de trámite: <strong className="font-mono">{codigoLimpio}</strong>
      </p>
      <BotonConfirmar codigo={codigoLimpio} />
    </>
  );
}