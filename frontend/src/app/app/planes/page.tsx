import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ARCHIVOS_GRATIS, MATERIAS_GRATIS, planDe } from "@/lib/logica/trabas";
import { pagosHabilitadosPara } from "@/lib/pagos/modo";
import { fechaLarga } from "@/lib/pagos/fecha";
import Suscribirse from "./Suscribirse";
import DarDeBaja from "./DarDeBaja";

// Planes: qué incluye el gratis y qué el completo. Acá va a ir el botón para suscribirse (con los pagos).
export default function PlanesPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-5 pb-10 pt-12 lg:max-w-4xl lg:px-10">
      <Link href="/app" className="text-sm font-semibold text-acento hover:underline">
        ← Volver
      </Link>
      <h1 className="text-[28px] font-bold leading-tight tracking-tight">Planes</h1>
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Contenido />
      </Suspense>
    </main>
  );
}

async function Contenido() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const [{ data: perfil }, { data: precio }, { data: suscripcion }] = await Promise.all([
    supabase.from("perfiles").select("plan").eq("id", user.id).maybeSingle(),
    supabase.from("precios").select("precio_ars").eq("id", "mensual").maybeSingle(),
    supabase
      .from("suscripciones")
      .select("estado, pago_hasta")
      .eq("usuario_id", user.id)
      .in("estado", ["authorized", "paused", "cancelled"])
      .order("actualizado_en", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const habilitado = pagosHabilitadosPara(user.email);
  const hasta = fechaLarga(suscripcion?.pago_hasta as string | null | undefined);
  const plan = planDe(perfil?.plan);
  const pesos = precio ? `$${Number(precio.precio_ars).toLocaleString("es-AR", { maximumFractionDigits: 0 })}` : null;

  return (
    <>
      <p className="text-suave">
        Tu plan actual: <strong className="text-tinta">{plan === "completo" ? "Completo" : "Gratis"}</strong>
      </p>

      {/* En la compu, los dos planes lado a lado */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start">
      <section className="flex flex-col gap-3 rounded-3xl bg-superficie p-5 shadow-sm">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Gratis</h2>
          <span className="font-bold">$0</span>
        </div>
        <Lista
          si={[
            "Tu plan de estudios y tus correlativas",
            "Avance, promedio y qué podés cursar y rendir",
            `Tareas, parciales y fechas en ${MATERIAS_GRATIS} materias por cuatrimestre`,
            `Hasta ${ARCHIVOS_GRATIS} archivos (20 MB en total)`,
            "Conectás la UV y ves cuántas fechas encontramos",
          ]}
          no={["Tareas, parciales y fechas en todas tus materias", "Archivos sin límite de cantidad", "Traer tus fechas de la UV"]}
        />
      </section>

      <section className="flex flex-col gap-3 rounded-3xl border-2 border-acento bg-superficie p-5 shadow-sm">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Completo</h2>
          {pesos && (
            <span className="font-bold">
              {pesos} <span className="text-sm font-semibold text-suave">por mes</span>
            </span>
          )}
        </div>
        <Lista
          si={[
            "Todo lo del plan gratis",
            "Tareas, parciales y fechas en todas tus materias",
            "Archivos y apuntes en todas tus materias (200 MB en total)",
            "Tus fechas de la UV, traídas y al día",
          ]}
          no={[]}
        />
        {plan === "completo" ? (
          suscripcion?.estado === "authorized" ? (
            // Suscripción activa: cuándo se renueva y el botón de baja.
            <>
              <p className="rounded-xl bg-acento-claro px-4 py-3 text-sm font-semibold text-acento-hover">
                Tenés el plan completo. {hasta ? `Se renueva el ${hasta}.` : ""} ¡Gracias por bancar Agendu!
              </p>
              <DarDeBaja hasta={hasta} />
            </>
          ) : suscripcion?.estado === "cancelled" ? (
            <p className="rounded-xl bg-arena px-4 py-3 text-sm font-semibold text-arena-tinta">
              Diste de baja tu suscripción. {hasta ? `Tenés el plan completo hasta el ${hasta}.` : ""} No se te va a
              cobrar más.
            </p>
          ) : (
            <p className="rounded-xl bg-acento-claro px-4 py-3 text-sm font-semibold text-acento-hover">
              Ya tenés el plan completo. ¡Gracias por bancar Agendu!
            </p>
          )
                ) : habilitado ? (
          <>
            {process.env.PAGOS_MODO === "prueba" && Number(process.env.PAGOS_MONTO_PRUEBA) > 0 && (
              <p className="rounded-xl bg-arena px-4 py-3 text-sm font-semibold text-arena-tinta">
                Modo prueba: se cobra ${Number(process.env.PAGOS_MONTO_PRUEBA).toLocaleString("es-AR")} (solo lo ven las
                cuentas de prueba).
              </p>
            )}
            <Suscribirse emailInicial={user.email ?? ""} />
          </>
        ) : (
          <>
            <button
              type="button"
              disabled
              className="h-14 rounded-2xl bg-acento font-semibold text-white opacity-50"
            >
              Suscribirme
            </button>
            <p className="text-center text-xs text-suave">Muy pronto vas a poder suscribirte desde acá.</p>
          </>
        )}
        <p className="text-xs text-suave">
          Cancelás cuando quieras. Al suscribirte aceptás los{" "}
          <Link href="/terminos" className="font-semibold text-acento hover:underline">
            Términos y condiciones
          </Link>
          .
        </p>
      </section>
      </div>
    </>
  );
}

function Lista({ si, no }: { si: string[]; no: string[] }) {
  return (
    <ul className="flex flex-col gap-3 border-t border-linea pt-3 text-[15px] leading-snug">
      {si.map((t) => (
        <li key={t} className="flex gap-2.5">
          <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded-full bg-acento-claro text-xs font-extrabold text-acento-hover">
            ✓
          </span>
          {t}
        </li>
      ))}
      {no.map((t) => (
        <li key={t} className="flex gap-2.5 text-suave">
          <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded-full bg-bloqueo text-xs font-extrabold text-bloqueo-tinta">
            ✕
          </span>
          <span>
            <span className="sr-only">No incluye: </span>
            {t}
          </span>
        </li>
      ))}
    </ul>
  );
}