"use client";

import { useState, useTransition } from "react";
import {
  cerrarSinDevolucion,
  confirmarArrepentimientoAMano,
  devolverArrepentimiento,
  rechazarArrepentimiento,
} from "../acciones";

// Botones de un pedido: aprobar y devolver (con confirmación), cerrar sin devolución si no hay cobros,
// o rechazar con motivo.
export default function AccionesArrepentimiento({
  id,
  codigo,
  monto,
  puedeDevolver,
  reintento,
}: {
  id: string;
  codigo: string;
  monto: number;
  puedeDevolver: boolean;
  reintento: boolean;
}) {
  const [modo, setModo] = useState<"nada" | "confirmar" | "devolver" | "cerrar" | "rechazar">("nada");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [trabajando, iniciar] = useTransition();

  function devolver() {
    setError(null);
    iniciar(async () => {
      const r = await devolverArrepentimiento(id);
      if (r?.error) setError(r.error);
      setModo("nada");
    });
  }

  function cerrar() {
    setError(null);
    iniciar(async () => {
      const r = await cerrarSinDevolucion(id);
      if (r?.error) setError(r.error);
      setModo("nada");
    });
  }

  function confirmarAMano() {
    setError(null);
    iniciar(async () => {
      const r = await confirmarArrepentimientoAMano(id);
      if (r?.error) setError(r.error);
      setModo("nada");
    });
  }

  function rechazar() {
    setError(null);
    iniciar(async () => {
      const r = await rechazarArrepentimiento(id, motivo);
      if (r?.error) setError(r.error);
      else setModo("nada");
    });
  }

  const pesos = `$${monto.toLocaleString("es-AR")}`;

  return (
    <div className="flex flex-col gap-2 border-t border-linea pt-3">
      {modo === "nada" && (
        <div className="flex flex-wrap gap-2">
          {!puedeDevolver && (
            <button
              type="button"
              onClick={() => setModo("confirmar")}
              className="h-10 rounded-xl bg-acento px-4 text-sm font-semibold text-white"
            >
              Confirmar a mano
            </button>
          )}
          {puedeDevolver && monto <= 0 && (
            <button
              type="button"
              onClick={() => setModo("cerrar")}
              className="h-10 rounded-xl bg-acento px-4 text-sm font-semibold text-white"
            >
              Cerrar sin devolución
            </button>
          )}
          {puedeDevolver && monto > 0 && (
            <button
              type="button"
              onClick={() => setModo("devolver")}
              className="h-10 rounded-xl bg-acento px-4 text-sm font-semibold text-white"
            >
              {reintento ? "Reintentar devolución" : "Aprobar y devolver"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setModo("rechazar")}
            className="h-10 rounded-xl border border-linea px-4 text-sm font-semibold"
          >
            Rechazar
          </button>
        </div>
      )}

      {modo === "confirmar" && (
        <div className="flex flex-col gap-2 rounded-xl bg-arena p-3 text-sm text-arena-tinta">
          <p>
            Confirmalo solo si el alumno <strong>respondió desde el mail del pedido</strong>. Se cancela su suscripción y
            el pedido pasa a «Para revisar».
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setModo("nada")} className="h-10 rounded-xl border border-linea bg-superficie px-4 font-semibold text-tinta">
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirmarAMano}
              disabled={trabajando}
              className="h-10 rounded-xl bg-acento px-4 font-semibold text-white disabled:opacity-50"
            >
              {trabajando ? "Confirmando…" : "Sí, respondió: confirmar"}
            </button>
          </div>
        </div>
      )}

      {modo === "devolver" && (
        <div className="flex flex-col gap-2 rounded-xl bg-arena p-3 text-sm text-arena-tinta">
          <p>
            ¿Devolver <strong>{pesos}</strong> del pedido <strong className="font-mono">{codigo}</strong>? El alumno pasa
            al plan gratis. No se puede deshacer.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setModo("nada")} className="h-10 rounded-xl border border-linea bg-superficie px-4 font-semibold text-tinta">
              Cancelar
            </button>
            <button
              type="button"
              onClick={devolver}
              disabled={trabajando}
              className="h-10 rounded-xl bg-acento px-4 font-semibold text-white disabled:opacity-50"
            >
              {trabajando ? "Devolviendo…" : `Sí, devolver ${pesos}`}
            </button>
          </div>
        </div>
      )}

      {modo === "cerrar" && (
        <div className="flex flex-col gap-2 rounded-xl bg-arena p-3 text-sm text-arena-tinta">
          <p>
            No hay ningún cobro para devolver (ya se le devolvió antes o no llegó a pagar). Su suscripción ya quedó
            cancelada. ¿Cerrar el pedido <strong className="font-mono">{codigo}</strong> sin devolver nada?
          </p>
          <p>
            Si el alumno dice que sí pagó, no lo cierres: esperá unos minutos y recargá, porque el cobro puede tardar en
            llegar.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setModo("nada")} className="h-10 rounded-xl border border-linea bg-superficie px-4 font-semibold text-tinta">
              Cancelar
            </button>
            <button
              type="button"
              onClick={cerrar}
              disabled={trabajando}
              className="h-10 rounded-xl bg-acento px-4 font-semibold text-white disabled:opacity-50"
            >
              {trabajando ? "Cerrando…" : "Sí, cerrar sin devolución"}
            </button>
          </div>
        </div>
      )}

      {modo === "rechazar" && (
        <div className="flex flex-col gap-2">
          <label htmlFor={`motivo-${id}`} className="text-sm font-semibold">
            Motivo del rechazo
          </label>
          <input
            id={`motivo-${id}`}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={500}
            placeholder="Ej.: pasaron más de 10 días desde la contratación"
            className="h-10 rounded-xl border border-linea bg-superficie px-3 text-sm outline-none focus:border-acento"
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => setModo("nada")} className="h-10 rounded-xl border border-linea px-4 text-sm font-semibold">
              Cancelar
            </button>
            <button
              type="button"
              onClick={rechazar}
              disabled={trabajando || motivo.trim().length < 5}
              className="h-10 rounded-xl bg-error px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {trabajando ? "Guardando…" : "Rechazar pedido"}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}