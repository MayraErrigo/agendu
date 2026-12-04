import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigirAdmin } from "@/lib/datos/admin";
import MarcoAdmin from "@/components/admin/MarcoAdmin";
import { fechaHora } from "@/components/admin/Fecha";
import CambiarPlan from "../CambiarPlan";

export const metadata: Metadata = {
  title: "Ficha · Panel · Agendu",
  robots: { index: false, follow: false },
};

type Ficha = {
  datos: {
    id: string;
    email: string;
    nombre: string | null;
    plan: string;
    carrera: string | null;
    creado_en: string;
    ultimo_ingreso: string | null;
    es_admin: boolean;
  };
  uso: {
    materias_con_estado: number;
    tareas: number;
    fechas: number;
    archivos: number;
    espacio_usado: number;
    espacio_limite: number | null;
    calendario: string | null;
  };
  suscripciones: {
    mp_id: string;
    estado: string;
    monto: number | null;
    creado_en: string;
    actualizado_en: string;
    pago_hasta: string | null;
    devuelta: boolean;
  }[];
  pagos: {
    mp_id: string;
    suscripcion_id: string | null;
    monto: number | null;
    estado: string | null;
    fecha: string;
    devuelto: boolean;
  }[];
  arrepentimientos: {
    codigo: string;
    estado: string;
    motivo: string | null;
    creado_en: string;
    resuelto_en: string | null;
    motivo_rechazo: string | null;
  }[];
  reportes: {
    tipo: string;
    categoria: string | null;
    materia_nombre: string | null;
    detalle: string | null;
    estado: string;
    creado_en: string;
  }[];
};

type Evento = { fecha: string; texto: string; detalle?: string | null; tono: "bien" | "mal" | "neutro" | "aviso" };

const DIA = 24 * 3600_000;
const ARREPENTIMIENTO: Record<string, string> = {
  devuelto: "se le devolvió el dinero",
  rechazado: "se rechazó",
  atendido: "se cerró sin devolución (no había cobros)",
  error: "la devolución dio error",
};
const OPINION: Record<string, string> = {
  me_gusta: "Me gusta",
  no_entendi: "No se entiende",
  me_falta: "Me falta",
  otra: "Otra",
};

// "3/12/2026", en hora de Argentina.
function fecha(valor: string | null | undefined): string {
  if (!valor) return "?";
  return new Date(valor).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" });
}

// "hoy", "ayer", "hace 5 días", "hace 3 meses".
function hace(valor: string | null | undefined): string {
  if (!valor) return "nunca";
  const dias = Math.floor((Date.now() - new Date(valor).getTime()) / DIA);
  if (dias <= 0) return "hoy";
  if (dias === 1) return "ayer";
  if (dias < 60) return `hace ${dias} días`;
  return `hace ${Math.floor(dias / 30)} meses`;
}

// ¿La fecha todavía no llegó?
function esFutura(valor: string | null | undefined): boolean {
  return valor ? new Date(valor).getTime() > Date.now() : false;
}

const pesos = (n: number) => `$${n.toLocaleString("es-AR", { maximumFractionDigits: 0 })}`;

// Ficha de un alumno: quién es, cuánto usa Agendu y toda su historia de pagos y pedidos.
export default function FichaPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <MarcoAdmin titulo="Ficha del alumno">
      <Link href="/admin/usuarios" className="-mt-3 text-sm font-semibold text-acento hover:underline">
        ← Usuarios
      </Link>
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Contenido params={params} />
      </Suspense>
    </MarcoAdmin>
  );
}

async function Contenido({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await exigirAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return <p className="text-suave">No encontramos a ese usuario.</p>;

  const { data, error } = await supabase.rpc("admin_ficha_usuario", { p_id: id });
  if (error) {
    return (
      <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
        No pudimos cargar la ficha.
      </p>
    );
  }
  if (!data) return <p className="text-suave">No encontramos a ese usuario. Puede que haya borrado su cuenta.</p>;
  const f = data as Ficha;
  const d = f.datos;

  // ---- Números de pagos ----
  const aprobados = f.pagos.filter((p) => p.estado === "approved" || p.estado === "refunded");
  const cobrado = aprobados.reduce((s, p) => s + Number(p.monto ?? 0), 0);
  const devuelto = aprobados.filter((p) => p.devuelto).reduce((s, p) => s + Number(p.monto ?? 0), 0);
  const mesesPagos = aprobados.filter((p) => !p.devuelto).length;
  const conCobro = new Set(aprobados.map((p) => p.suscripcion_id));

  // ---- Situación de hoy (la suscripción más reciente que no quedó a medio pagar) ----
  const ultima = f.suscripciones.find((s) => s.estado !== "pending");
  const vigente = esFutura(ultima?.pago_hasta);
  let situacion: { texto: string; tono: Evento["tono"] };
  if (ultima?.estado === "authorized") {
    situacion = { texto: `Suscripción activa · se renueva el ${fecha(ultima.pago_hasta)}`, tono: "bien" };
  } else if (ultima?.estado === "paused") {
    situacion = { texto: "Suscripción pausada: Mercado Pago no pudo cobrarle", tono: "aviso" };
  } else if (ultima?.estado === "cancelled" && ultima.devuelta) {
    situacion = { texto: "Se arrepintió y se le devolvió el dinero", tono: "neutro" };
  } else if (ultima?.estado === "cancelled") {
    situacion = vigente
      ? { texto: `Dio de baja · tiene el plan completo hasta el ${fecha(ultima.pago_hasta)}`, tono: "aviso" }
      : { texto: "Dio de baja · ya no paga", tono: "neutro" };
  } else if (d.plan === "completo") {
    situacion = { texto: "Plan completo dado a mano (sin suscripción)", tono: "neutro" };
  } else {
    situacion = { texto: "Nunca se suscribió", tono: "neutro" };
  }

  // ---- Historia, de lo más nuevo a lo más viejo ----
  const eventos: Evento[] = [{ fecha: d.creado_en, texto: "Creó su cuenta", tono: "neutro" }];
  for (const s of f.suscripciones) {
    const monto = s.monto ? ` de ${pesos(Number(s.monto))} por mes` : "";
    if (s.estado === "pending" || (!conCobro.has(s.mp_id) && s.estado === "cancelled" && !s.devuelta)) {
      eventos.push({ fecha: s.creado_en, texto: `Abrió el pago${monto} y no lo terminó`, tono: "neutro" });
      continue;
    }
    eventos.push({ fecha: s.creado_en, texto: `Se suscribió al plan completo${monto}`, tono: "bien" });
    if (s.estado === "paused") eventos.push({ fecha: s.actualizado_en, texto: "Se pausó la suscripción (problema con el cobro)", tono: "aviso" });
    if (s.estado === "cancelled") {
      eventos.push({
        fecha: s.actualizado_en,
        texto: s.devuelta ? "Se canceló la suscripción por arrepentimiento" : "Dio de baja la suscripción",
        tono: "mal",
      });
    }
  }
  for (const p of f.pagos) {
    const monto = pesos(Number(p.monto ?? 0));
    if (p.estado === "approved" || p.estado === "refunded") {
      eventos.push({ fecha: p.fecha, texto: `Pagó ${monto}${p.devuelto ? " · después se le devolvió" : ""}`, tono: p.devuelto ? "neutro" : "bien" });
    } else if (p.estado === "rejected") {
      eventos.push({ fecha: p.fecha, texto: `Mercado Pago rechazó un cobro de ${monto}`, tono: "aviso" });
    }
  }
  for (const a of f.arrepentimientos) {
    eventos.push({ fecha: a.creado_en, texto: `Pidió el arrepentimiento ${a.codigo}`, detalle: a.motivo, tono: "aviso" });
    if (a.resuelto_en && ARREPENTIMIENTO[a.estado]) {
      eventos.push({
        fecha: a.resuelto_en,
        texto: `Arrepentimiento ${a.codigo}: ${ARREPENTIMIENTO[a.estado]}`,
        detalle: a.estado === "rechazado" ? a.motivo_rechazo : null,
        tono: a.estado === "error" ? "mal" : "neutro",
      });
    }
  }
  for (const r of f.reportes) {
    const texto =
      r.tipo === "opinion"
        ? `Dejó una opinión: ${OPINION[r.categoria ?? ""] ?? "Otra"}`
        : r.tipo === "falta_materia"
          ? `Reportó que falta una materia${r.materia_nombre ? `: ${r.materia_nombre}` : ""}`
          : "Reportó un error en el plan";
    eventos.push({ fecha: r.creado_en, texto, detalle: r.detalle, tono: "neutro" });
  }
  eventos.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

  const mb = (n: number) => `${(n / 1048576).toLocaleString("es-AR", { maximumFractionDigits: 1 })} MB`;
  const colores: Record<Evento["tono"], string> = {
    bien: "bg-acento",
    mal: "bg-error",
    aviso: "bg-arena-tinta",
    neutro: "bg-linea",
  };
  const fondoSituacion: Record<Evento["tono"], string> = {
    bien: "bg-acento-claro text-acento-hover",
    mal: "bg-error-claro text-error",
    aviso: "bg-arena text-arena-tinta",
    neutro: "bg-fondo text-tinta",
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-start">
      {/* Columna izquierda: quién es, su plan, números y uso */}
      <div className="flex flex-col gap-4">
        <section className="flex flex-col gap-3 rounded-2xl bg-superficie p-5 shadow-sm">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-xl font-bold">{d.nombre || "Sin nombre"}</h2>
            <span className="break-all text-sm text-suave">{d.email}</span>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-suave">Carrera</dt>
            <dd>{d.carrera ?? "Todavía no eligió"}</dd>
            <dt className="text-suave">Alta</dt>
            <dd>
              {fecha(d.creado_en)} ({hace(d.creado_en)})
            </dd>
            <dt className="text-suave">Último ingreso</dt>
            <dd>{d.ultimo_ingreso ? `${fechaHora(d.ultimo_ingreso)} (${hace(d.ultimo_ingreso)})` : "Nunca"}</dd>
          </dl>
          {d.es_admin && (
            <p className="rounded-xl bg-arena px-3 py-2 text-sm font-semibold text-arena-tinta">Es administradora.</p>
          )}
        </section>

        <section className="flex flex-col gap-3 rounded-2xl bg-superficie p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-bold">Plan</h2>
            <CambiarPlan usuarioId={d.id} plan={d.plan === "completo" ? "completo" : "gratis"} />
          </div>
          <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${fondoSituacion[situacion.tono]}`}>{situacion.texto}</p>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Numero titulo="Pagó en total" valor={pesos(cobrado)} />
            <Numero titulo="Devuelto" valor={pesos(devuelto)} />
            <Numero titulo="Meses pagos" valor={String(mesesPagos)} />
          </div>
          {f.arrepentimientos.length > 0 && (
            <p className="text-sm text-suave">
              Pidió {f.arrepentimientos.length === 1 ? "1 arrepentimiento" : `${f.arrepentimientos.length} arrepentimientos`}.
            </p>
          )}
        </section>

        <section className="flex flex-col gap-3 rounded-2xl bg-superficie p-5 shadow-sm">
          <h2 className="font-bold">Cuánto usa Agendu</h2>
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            <Numero titulo="Materias marcadas" valor={String(f.uso.materias_con_estado)} />
            <Numero titulo="Tareas" valor={String(f.uso.tareas)} />
            <Numero titulo="Fechas" valor={String(f.uso.fechas)} />
            <Numero titulo="Archivos" valor={String(f.uso.archivos)} />
          </div>
          <p className="text-sm text-suave">
            Espacio: {mb(f.uso.espacio_usado)}
            {f.uso.espacio_limite ? ` de ${mb(f.uso.espacio_limite)}` : ""} · Calendario:{" "}
            {f.uso.calendario ? (f.uso.calendario === "uv" ? "UV conectada" : `${f.uso.calendario} conectado`) : "no conectó"}
          </p>
        </section>
      </div>

      {/* Columna derecha: la historia */}
      <section className="flex flex-col gap-3 rounded-2xl bg-superficie p-5 shadow-sm">
        <h2 className="font-bold">Historia</h2>
        <ol className="flex flex-col">
          {eventos.map((e, i) => (
            <li key={i} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${colores[e.tono]}`} aria-hidden="true" />
                {i < eventos.length - 1 && <span className="w-px flex-1 bg-linea" aria-hidden="true" />}
              </div>
              <div className="flex min-w-0 flex-col gap-0.5 pb-4">
                <span className="text-xs text-suave">{fechaHora(e.fecha)}</span>
                <span className="text-[15px]">{e.texto}</span>
                {e.detalle && (
                  <span className="whitespace-pre-wrap rounded-lg bg-fondo px-2.5 py-1.5 text-sm text-suave">«{e.detalle}»</span>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function Numero({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl bg-fondo px-2 py-2.5">
      <span className="text-lg font-bold">{valor}</span>
      <span className="text-xs text-suave">{titulo}</span>
    </div>
  );
}