import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { leerSuscripcion } from "@/lib/pagos/mercadopago";
import { aplicarSuscripcion } from "@/lib/pagos/aplicar";

// Adonde vuelve el alumno después de pagar en Mercado Pago.
// Si Mercado Pago nos pasa el número de suscripción, confirmamos el estado en el momento
// (sin esperar el aviso), siempre que la suscripción sea de este alumno.
export default function GraciasPage({ searchParams }: { searchParams: Promise<{ preapproval_id?: string }> }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-5 py-12 text-center">
      <Suspense fallback={<p className="text-suave">Confirmando tu pago…</p>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Contenido({ searchParams }: { searchParams: Promise<{ preapproval_id?: string }> }) {
  const { preapproval_id } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  let estado: string | null = null;
  if (preapproval_id) {
    try {
      const s = await leerSuscripcion(preapproval_id);
      if (s.external_reference === user.id) {
        await aplicarSuscripcion(supabase, s, user.id);
        estado = s.status;
      }
    } catch (error) {
      console.error("gracias:", error instanceof Error ? error.message : error);
    }
  }

  const listo = estado === "authorized";
  return (
    <>
      <h1 className="text-[26px] font-bold leading-tight">{listo ? "¡Listo! Ya tenés el plan completo" : "Estamos confirmando tu pago"}</h1>
      <p className="text-suave">
        {listo
          ? "Ya podés usar tareas, parciales, fechas y archivos en todas tus materias."
          : "Mercado Pago nos avisa en unos minutos. Cuando se confirme, el plan completo se activa solo."}
      </p>
      <Link
        href="/app"
        className="flex h-14 items-center justify-center rounded-2xl bg-acento font-semibold text-white transition hover:bg-acento-hover"
      >
        Ir a Agendu
      </Link>
      <Link href="/app/planes" className="text-sm font-semibold text-acento hover:underline">
        Ver mi plan
      </Link>
    </>
  );
}