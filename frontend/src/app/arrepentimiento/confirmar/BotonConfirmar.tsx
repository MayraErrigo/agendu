"use client";

import { useState, useTransition } from "react";
import { confirmarArrepentimiento } from "../acciones";

export default function BotonConfirmar({ codigo }: { codigo: string }) {
  const [listo, setListo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmando, iniciar] = useTransition();

  function confirmar() {
    setError(null);
    iniciar(async () => {
      const resultado = await confirmarArrepentimiento(codigo);
      if ("error" in resultado) setError(resultado.error);
      else setListo(true);
    });
  }

  if (listo) {
    return (
      <div role="status" className="flex flex-col gap-2 rounded-3xl bg-acento-claro p-5 text-acento-hover">
        <span className="font-bold">Listo, recibimos tu confirmación.</span>
        <span className="text-sm">
          Cancelamos tu suscripción y en los próximos días te devolvemos el dinero al mismo medio de pago. Te avisa
          Mercado Pago cuando se acredite. Tu código es <strong className="font-mono">{codigo}</strong>.
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={confirmar}
        disabled={confirmando}
        className="h-14 rounded-2xl bg-acento font-semibold text-white transition hover:bg-acento-hover disabled:opacity-50"
      >
        {confirmando ? "Confirmando…" : "Sí, cancelar y pedir la devolución"}
      </button>
      {error && (
        <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}