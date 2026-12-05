import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigirAdmin } from "@/lib/datos/admin";
import MarcoAdmin from "@/components/admin/MarcoAdmin";

export const metadata: Metadata = {
  title: "Panel · Agendu",
  robots: { index: false, follow: false },
};

type Metricas = {
  devoluciones_error: number;
  arrepentimientos: { codigo: string; estado: "confirmado" | "pendiente"; creado_en: string }[];
  pausados: number;
  reportes: number;
  opiniones: number;
  usuarios: number;
  altas_mes: number;
  altas_mes_anterior: number;
  activos_7_dias: number;
  suscriptos: number;
  suscripciones_mes: number;
  ingresos_mes: number;
  ingresos_mes_anterior: number;
  bajas_mes: number;
  arrepentimientos_mes: number;
  precio: number | null;
  altas_semanas: { semana: string; cantidad: number }[];
};

type Pendiente = { texto: string; detalle?: string; href: string; tono: "rojo" | "naranja" | "amarillo" | "gris" };

const DIA = 24 * 3600_000;
const pesos = (n: number) => `$${Number(n).toLocaleString("es-AR", { maximumFractionDigits: 0 })}`;

// "hoy", "ayer", "hace 3 días".
function hace(valor: string): string {
  const dias = Math.floor((Date.now() - new Date(valor).getTime()) / DIA);
  if (dias <= 0) return "hoy";
  if (dias === 1) return "ayer";
  return `hace ${dias} días`;
}

// "3 más que el mes pasado", "igual que el mes pasado", "4 menos que el mes pasado".
function comparacion(ahora: number, antes: number, formato: (n: number) => string = String): string {
  const diferencia = ahora - antes;
  if (diferencia === 0) return "igual que el mes pasado";
  return `${formato(Math.abs(diferencia))} ${diferencia > 0 ? "más" : "menos"} que el mes pasado`;
}

// "1 nuevo", "3 nuevos".
const nuevos = (n: number) => `${n} ${n === 1 ? "nuevo" : "nuevos"} este mes`;

// "30/11", el lunes de cada semana.
function diaMes(iso: string): string {
  const [, mes, dia] = iso.split("-");
  return `${Number(dia)}/${Number(mes)}`;
}

// Portada del panel: lo que hay que hacer hoy y cómo va Agendu este mes.
export default function PanelPage() {
  return (
    <MarcoAdmin titulo="Resumen">
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Resumen />
      </Suspense>
    </MarcoAdmin>
  );
}

async function Resumen() {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase.rpc("admin_metricas");
  if (error || !data) {
    return (
      <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
        No pudimos cargar el resumen.
      </p>
    );
  }
  const m = data as Metricas;

  // ---------- Para hacer hoy ----------
  const pendientes: Pendiente[] = [];
  if (m.devoluciones_error > 0) {
    pendientes.push({
      texto: m.devoluciones_error === 1 ? "1 devolución falló" : `${m.devoluciones_error} devoluciones fallaron`,
      detalle: "Revisá el error y reintentala.",
      href: "/admin/arrepentimientos",
      tono: "rojo",
    });
  }
  for (const a of m.arrepentimientos) {
    pendientes.push({
      texto: `Arrepentimiento ${a.codigo} · pidió ${hace(a.creado_en)}`,
      detalle: a.estado === "pendiente" ? "Sin confirmar: escribile a su mail." : "Para revisar y devolver.",
      href: "/admin/arrepentimientos",
      tono: a.estado === "confirmado" ? "naranja" : "amarillo",
    });
  }
  if (m.pausados > 0) {
    pendientes.push({
      texto: m.pausados === 1 ? "1 alumno con la suscripción pausada" : `${m.pausados} alumnos con la suscripción pausada`,
      detalle: "Mercado Pago no pudo cobrarles. Van a perder el plan completo si no se resuelve.",
      href: "/admin/usuarios?ver=problema",
      tono: "amarillo",
    });
  }
  if (m.reportes > 0) {
    pendientes.push({
      texto: m.reportes === 1 ? "1 reporte sin revisar" : `${m.reportes} reportes sin revisar`,
      href: "/admin/reportes",
      tono: "gris",
    });
  }
  if (m.opiniones > 0) {
    pendientes.push({
      texto: m.opiniones === 1 ? "1 opinión sin leer" : `${m.opiniones} opiniones sin leer`,
      href: "/admin/opiniones",
      tono: "gris",
    });
  }

  const punto: Record<Pendiente["tono"], string> = {
    rojo: "bg-error",
    naranja: "bg-arena-tinta",
    amarillo: "bg-arena",
    gris: "bg-linea",
  };

  // ---------- Cómo va Agendu ----------
  const conversion = m.usuarios > 0 ? Math.round((m.suscriptos / m.usuarios) * 1000) / 10 : 0;
  const estimado = m.precio ? m.suscriptos * Number(m.precio) : null;
  const maximo = Math.max(1, ...m.altas_semanas.map((s) => s.cantidad));

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">Para hacer hoy</h2>
        {pendientes.length === 0 ? (
          <p className="rounded-2xl bg-acento-claro px-5 py-4 font-semibold text-acento-hover">Todo al día ✓</p>
        ) : (
          <ul className="flex flex-col divide-y divide-linea overflow-hidden rounded-2xl bg-superficie shadow-sm">
            {pendientes.map((p, i) => (
              <li key={i}>
                <Link href={p.href} className="flex items-start gap-3 px-4 py-3 transition hover:bg-fondo">
                  <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${punto[p.tono]}`} aria-hidden="true" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={`font-semibold ${p.tono === "rojo" ? "text-error" : ""}`}>{p.texto}</span>
                    {p.detalle && <span className="text-sm text-suave">{p.detalle}</span>}
                  </span>
                  <span className="text-suave" aria-hidden="true">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">Cómo va Agendu este mes</h2>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Grande
            titulo="Usuarios"
            valor={m.usuarios.toLocaleString("es-AR")}
            nota={`${nuevos(m.altas_mes)} (${comparacion(m.altas_mes, m.altas_mes_anterior)})`}
            href="/admin/usuarios"
          />
          <Grande
            titulo="Activos últimos 7 días"
            valor={m.activos_7_dias.toLocaleString("es-AR")}
            nota={m.usuarios > 0 ? `${Math.round((m.activos_7_dias / m.usuarios) * 100)}% de los usuarios entró esta semana` : "—"}
          />
          <Grande
            titulo="Suscriptos pagando"
            valor={m.suscriptos.toLocaleString("es-AR")}
            nota={nuevos(m.suscripciones_mes)}
            href="/admin/usuarios?ver=pagando"
          />
          <Grande
            titulo="Ingresos del mes"
            valor={pesos(m.ingresos_mes)}
            nota={comparacion(Number(m.ingresos_mes), Number(m.ingresos_mes_anterior), pesos)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Chico titulo="Conversión" valor={`${conversion.toLocaleString("es-AR")}%`} nota="de los usuarios paga" />
          <Chico titulo="Ingreso mensual estimado" valor={estimado !== null ? pesos(estimado) : "—"} nota="si nadie se da de baja" />
          <Chico titulo="Bajas del mes" valor={String(m.bajas_mes)} nota="dejaron de pagar" />
          <Chico titulo="Arrepentimientos del mes" valor={String(m.arrepentimientos_mes)} nota="pedidos de devolución" />
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl bg-superficie p-5 shadow-sm">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-bold">Altas por semana</h2>
          <p className="text-sm text-suave">Cuentas nuevas en las últimas 12 semanas (de lunes a domingo).</p>
        </div>
        <div className="flex h-44 items-end gap-0.5 border-b border-linea" aria-hidden="true">
          {m.altas_semanas.map((s, i) => {
            const ultima = i === m.altas_semanas.length - 1;
            const mostrar = ultima || s.cantidad === maximo;
            return (
              <div key={s.semana} className="group relative flex h-full flex-1 flex-col items-center justify-end">
                {/* El número: siempre en la semana actual y en la más alta; en las otras, al pasar el mouse. */}
                <span
                  className={`mb-1 text-xs font-semibold tabular-nums ${mostrar ? "text-tinta" : "text-suave opacity-0 group-hover:opacity-100"}`}
                >
                  {s.cantidad}
                </span>
                <div
                  className={`w-full max-w-10 rounded-t ${ultima ? "bg-acento" : "bg-acento/60 group-hover:bg-acento"}`}
                  style={{ height: `${(s.cantidad / maximo) * 85}%`, minHeight: s.cantidad > 0 ? 3 : 0 }}
                />
              </div>
            );
          })}
        </div>
        <div className="flex gap-0.5 text-[11px] text-suave" aria-hidden="true">
          {m.altas_semanas.map((s, i) => (
            <span key={s.semana} className="flex-1 text-center tabular-nums">
              {i % 2 === 1 || i === m.altas_semanas.length - 1 ? diaMes(s.semana) : ""}
            </span>
          ))}
        </div>
        {/* La misma información, como tabla, para lectores de pantalla */}
        <table className="sr-only">
          <caption>Altas por semana</caption>
          <thead>
            <tr>
              <th scope="col">Semana del</th>
              <th scope="col">Cuentas nuevas</th>
            </tr>
          </thead>
          <tbody>
            {m.altas_semanas.map((s) => (
              <tr key={s.semana}>
                <td>{diaMes(s.semana)}</td>
                <td>{s.cantidad}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

function Grande({ titulo, valor, nota, href }: { titulo: string; valor: string; nota: string; href?: string }) {
  const contenido = (
    <>
      <span className="text-sm text-suave">{titulo}</span>
      <span className="text-3xl font-bold tabular-nums">{valor}</span>
      <span className="text-xs text-suave">{nota}</span>
    </>
  );
  const clases = "flex flex-col gap-1 rounded-2xl bg-superficie p-4 shadow-sm";
  return href ? (
    <Link href={href} className={`${clases} transition hover:ring-2 hover:ring-acento-claro`}>
      {contenido}
    </Link>
  ) : (
    <div className={clases}>{contenido}</div>
  );
}

function Chico({ titulo, valor, nota }: { titulo: string; valor: string; nota: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl border border-linea px-4 py-3">
      <span className="text-xs text-suave">{titulo}</span>
      <span className="text-lg font-bold tabular-nums">{valor}</span>
      <span className="text-xs text-suave">{nota}</span>
    </div>
  );
};