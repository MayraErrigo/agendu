"use client";

import { useState, useTransition } from "react";
import { cambiarPlan } from "../acciones";

// El plan de un usuario y el botón para cambiarlo (con "¿Seguro?" antes).
// "sinEtiqueta": solo el botón (en la lista de usuarios, donde el plan ya se ve en "Situación").
export default function CambiarPlan({
  usuarioId,
  plan,
  sinEtiqueta = false,
}: {
  usuarioId: string;
  plan: "gratis" | "completo";
  sinEtiqueta?: boolean;
}) {
  const otro = plan === "completo" ? "gratis" : "completo";
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  function cambiar() {
    setError(null);
    iniciar(async () => {
      const resultado = await cambiarPlan(usuarioId, otro);
      if (resultado?.error) setError(resultado.error);
      setConfirmando(false);
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 md:items-end">
      {!sinEtiqueta && (
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-bold ${
            plan === "completo" ? "bg-acento-claro text-acento-hover" : "bg-bloqueo text-bloqueo-tinta"
          }`}
        >
          {plan === "completo" ? "Completo" : "Gratis"}
        </span>
      )}
      {confirmando ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setConfirmando(false)}
            className="h-9 whitespace-nowrap rounded-lg border border-linea px-3 text-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={cambiar}
            disabled={guardando}
            className="h-9 whitespace-nowrap rounded-lg bg-acento px-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {guardando ? "Guardando…" : `Sí, pasar a ${otro}`}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmando(true)}
          className="whitespace-nowrap text-sm font-semibold text-acento hover:underline"
        >
          Pasar a {otro}
        </button>
      )}
      {error && (
        <p role="alert" className="text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}