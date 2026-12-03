"use client";

import { useState, useTransition } from "react";
import { darDeBaja } from "./acciones";

// Botón de baja: cancela la suscripción (con un "¿Seguro?" antes). Tan fácil como suscribirse.
export default function DarDeBaja({ hasta }: { hasta: string | null }) {
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelando, iniciar] = useTransition();

  function confirmar() {
    setError(null);
    iniciar(async () => {
      const resultado = await darDeBaja();
      if (resultado?.error) setError(resultado.error);
      else setConfirmando(false);
    });
  }

  if (!confirmando) {
    return (
      <button
        type="button"
        onClick={() => setConfirmando(true)}
        className="h-12 rounded-2xl border border-linea font-semibold text-error transition hover:bg-error-claro"
      >
        Dar de baja mi suscripción
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-error-claro p-4 text-sm text-error">
      <p>
        No se te va a cobrar más.{" "}
        {hasta ? (
          <>
            Seguís con el plan completo hasta el <strong>{hasta}</strong> y después pasás al gratis, sin perder nada.
          </>
        ) : (
          "Pasás al plan gratis sin perder nada de lo que cargaste."
        )}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setConfirmando(false)}
          className="h-11 rounded-xl border border-linea bg-superficie font-semibold text-tinta"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={confirmar}
          disabled={cancelando}
          className="h-11 rounded-xl bg-error font-semibold text-white disabled:opacity-50"
        >
          {cancelando ? "Dando de baja…" : "Sí, dar de baja"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}