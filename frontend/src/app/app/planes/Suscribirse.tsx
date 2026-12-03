"use client";

import { useState, useTransition } from "react";
import { suscribirme } from "./acciones";

// Botón para suscribirse: primero pide el mail de la cuenta de Mercado Pago (puede no ser el de Agendu).
export default function Suscribirse({ emailInicial }: { emailInicial: string }) {
  const [email, setEmail] = useState(emailInicial);
  const [error, setError] = useState<string | null>(null);
  const [yendo, iniciar] = useTransition();

  function ir() {
    setError(null);
    iniciar(async () => {
      const resultado = await suscribirme(email);
      if ("error" in resultado) setError(resultado.error);
      else window.location.assign(resultado.url);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor="email-mp" className="text-sm font-semibold">
        ¿Con qué mail usás Mercado Pago?
      </label>
      <input
        id="email-mp"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="h-12 rounded-xl border border-linea bg-superficie px-4 outline-none focus:border-acento focus:ring-2 focus:ring-acento-claro"
      />
      <p className="-mt-1 text-xs text-suave">Tiene que ser el mail de la cuenta con la que vas a pagar.</p>
      <button
        type="button"
        onClick={ir}
        disabled={yendo || !email.trim()}
        className="h-14 rounded-2xl bg-acento font-semibold text-white transition hover:bg-acento-hover disabled:opacity-50"
      >
        {yendo ? "Yendo a Mercado Pago…" : "Suscribirme"}
      </button>
      {error && (
        <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}