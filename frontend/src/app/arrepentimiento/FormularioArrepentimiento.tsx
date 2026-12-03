"use client";

import { useActionState } from "react";
import Link from "next/link";
import { pedirArrepentimiento } from "./acciones";

const campo =
  "h-12 rounded-2xl border border-linea bg-superficie px-4 outline-none focus:border-acento focus:ring-2 focus:ring-acento-claro";

export default function FormularioArrepentimiento() {
  const [resultado, enviar, enviando] = useActionState(pedirArrepentimiento, null);

  if (resultado && "codigo" in resultado) {
    return (
      <div role="status" className="flex flex-col gap-3 rounded-3xl bg-acento-claro p-5 text-acento-hover">
        <span className="font-bold">Recibimos tu pedido.</span>
        <span>
          Tu código de trámite es <strong className="font-mono text-lg">{resultado.codigo}</strong>. Guardalo: te lo
          vamos a pedir si nos escribís.
        </span>
        {resultado.confirmarAhora ? (
          <>
            <span className="text-sm">Falta un paso: confirmá que querés cancelar.</span>
            <Link
              href={`/arrepentimiento/confirmar?codigo=${resultado.codigo}`}
              className="flex h-12 items-center justify-center rounded-2xl bg-acento font-semibold text-white"
            >
              Confirmar
            </Link>
          </>
        ) : (
          <>
            <span className="text-sm">
              Para cuidar tu cuenta, necesitamos confirmar que el pedido es tuyo. Lo más rápido es iniciar sesión en
              Agendu y confirmarlo. Si no, te vamos a escribir a ese mail para que nos lo confirmes respondiendo.
            </span>
            <Link
              href={`/login?volver=${encodeURIComponent(`/arrepentimiento/confirmar?codigo=${resultado.codigo}`)}`}
              className="flex h-12 items-center justify-center rounded-2xl bg-acento font-semibold text-white"
            >
              Iniciar sesión y confirmar
            </Link>
          </>
        )}
      </div>
    );
  }

  return (
    <form action={enviar} className="flex flex-col gap-4 rounded-3xl bg-superficie p-5 shadow-sm">
      {/* Campo trampa para robots: oculto para las personas */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="sitio">No completar</label>
        <input id="sitio" name="sitio" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-semibold">
          Mail de tu cuenta de Agendu
        </label>
        <input id="email" name="email" type="email" required maxLength={200} autoComplete="email" className={campo} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="motivo" className="text-sm font-semibold">
          Motivo <span className="font-normal text-suave">(opcional)</span>
        </label>
        <textarea
          id="motivo"
          name="motivo"
          rows={3}
          maxLength={1000}
          className="rounded-2xl border border-linea bg-superficie px-4 py-3 outline-none focus:border-acento focus:ring-2 focus:ring-acento-claro"
        />
      </div>

      {resultado && "error" in resultado && (
        <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
          {resultado.error}
        </p>
      )}

      <button
        type="submit"
        disabled={enviando}
        className="h-14 rounded-2xl bg-acento font-semibold text-white transition hover:bg-acento-hover disabled:opacity-50"
      >
        {enviando ? "Enviando…" : "Pedir la cancelación"}
      </button>
    </form>
  );
}