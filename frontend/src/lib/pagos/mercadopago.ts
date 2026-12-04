// Conexión con Mercado Pago. SOLO se usa desde el servidor (acciones, rutas de /api y páginas del servidor):
// usa el Access Token, que nunca tiene que llegar al navegador.
import { createHmac, timingSafeEqual } from "node:crypto";

const API = "https://api.mercadopago.com";

export type SuscripcionMP = {
  id: string;
  status: "pending" | "authorized" | "paused" | "cancelled";
  external_reference?: string | null; // el usuario de Agendu
  next_payment_date?: string | null; // hasta cuándo está pago
  auto_recurring?: { transaction_amount?: number } | null;
  init_point?: string;
};

export type CobroMP = {
  id: number | string;
  preapproval_id: string;
  transaction_amount?: number;
  status?: string;
  date_created?: string;
  debit_date?: string;
  payment?: { id?: number | string; status?: string } | null;
};

async function pedir<T>(
  ruta: string,
  opciones: { method?: string; body?: unknown; encabezados?: Record<string, string> } = {}
): Promise<T> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("Falta MP_ACCESS_TOKEN en las variables de entorno.");
  const respuesta = await fetch(`${API}${ruta}`, {
    method: opciones.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...opciones.encabezados },
    body: opciones.body ? JSON.stringify(opciones.body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!respuesta.ok) {
    const texto = await respuesta.text().catch(() => "");
    throw new Error(`Mercado Pago respondió ${respuesta.status} en ${ruta}: ${texto.slice(0, 300)}`);
  }
  return (await respuesta.json()) as T;
}

// Crea la suscripción mensual del alumno. Devuelve la dirección de Mercado Pago donde paga.
export function crearSuscripcion(datos: { usuarioId: string; emailMP: string; monto: number; volverA: string }) {
  return pedir<SuscripcionMP>("/preapproval", {
    method: "POST",
    body: {
      reason: "Agendu · Plan completo",
      external_reference: datos.usuarioId,
      payer_email: datos.emailMP,
      back_url: datos.volverA,
      status: "pending",
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: datos.monto,
        currency_id: "ARS",
      },
    },
  });
}

export function leerSuscripcion(id: string) {
  return pedir<SuscripcionMP>(`/preapproval/${encodeURIComponent(id)}`);
}

export function cancelarSuscripcion(id: string) {
  return pedir<SuscripcionMP>(`/preapproval/${encodeURIComponent(id)}`, { method: "PUT", body: { status: "cancelled" } });
}

export function leerCobro(id: string) {
  return pedir<CobroMP>(`/authorized_payments/${encodeURIComponent(id)}`);
}

// Todos los cobros de una suscripción (para no depender solo de los avisos de Mercado Pago).
// Mercado Pago los devuelve de a páginas: pedimos página por página hasta tenerlos todos.
export async function buscarCobros(suscripcionId: string): Promise<CobroMP[]> {
  const todos: CobroMP[] = [];
  for (let vuelta = 0; vuelta < 20; vuelta++) {
    const r = await pedir<{ results?: CobroMP[]; paging?: { total?: number } }>(
      `/authorized_payments/search?preapproval_id=${encodeURIComponent(suscripcionId)}&offset=${todos.length}`
    );
    const pagina = r.results ?? [];
    todos.push(...pagina);
    if (pagina.length === 0 || todos.length >= (r.paging?.total ?? 0)) break;
  }
  return todos;
}

// Devuelve un pago completo. La "clave única" hace que, aunque se toque dos veces o se reintente,
// Mercado Pago devuelva una sola vez.
export function devolverPago(pagoId: string, claveUnica: string) {
  return pedir<{ id: number | string; status?: string; amount?: number }>(
    `/v1/payments/${encodeURIComponent(pagoId)}/refunds`,
    { method: "POST", body: {}, encabezados: { "X-Idempotency-Key": claveUnica } }
  );
}

// ¿El aviso viene de verdad de Mercado Pago? Revisa la firma del encabezado x-signature
// con la clave secreta de webhooks de la aplicación (MP_WEBHOOK_SECRET).
export function firmaValida(firma: string | null, idPedido: string | null, dataId: string | null): boolean {
  const secreto = process.env.MP_WEBHOOK_SECRET;
  if (!secreto || !firma) return false;

  const partes = Object.fromEntries(
    firma.split(",").map((p) => {
      const [clave, ...resto] = p.split("=");
      return [clave.trim(), resto.join("=").trim()];
    })
  );
  const ts = partes.ts;
  const v1 = partes.v1;
  if (!ts || !v1) return false;

  // Formato que firma Mercado Pago (los valores que no vienen se omiten).
  let manifiesto = "";
  if (dataId) manifiesto += `id:${dataId.toLowerCase()};`;
  if (idPedido) manifiesto += `request-id:${idPedido};`;
  manifiesto += `ts:${ts};`;

  const esperado = createHmac("sha256", secreto).update(manifiesto).digest("hex");
  const a = Buffer.from(esperado);
  const b = Buffer.from(v1);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Diagnóstico: ¿de qué cuenta es el Access Token que está usando Agendu? (apodo y si es de prueba, sin claves)
export async function cuentaDelToken(): Promise<string> {
  try {
    const yo = await pedir<{ id?: number; nickname?: string; tags?: string[]; site_id?: string }>("/users/me");
    const prueba = (yo.tags ?? []).includes("test_user") ? "DE PRUEBA" : "REAL";
    return `cuenta ${prueba} · apodo ${yo.nickname ?? "?"} · país ${yo.site_id ?? "?"}`;
  } catch (e) {
    return `no se pudo leer la cuenta del token (${e instanceof Error ? e.message.slice(0, 120) : "?"})`;
  }
}