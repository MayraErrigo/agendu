"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Paso =
  | { tipo: "cargando" }
  | { tipo: "activar"; factorId: string; qr: string; clave: string } // primera vez: escanear el QR
  | { tipo: "codigo"; factorId: string } // las demás veces: solo el código
  | { tipo: "error"; texto: string };

export default function CodigoCelular() {
  const router = useRouter();
  const [paso, setPaso] = useState<Paso>({ tipo: "cargando" });
  const [codigo, setCodigo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      const supabase = createClient();
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error || !data) {
        if (!cancelado) setPaso({ tipo: "error", texto: "No pudimos cargar la verificación. Recargá la página." });
        return;
      }
      const activo = data.totp.find((f) => f.status === "verified");
      if (activo) {
        if (!cancelado) setPaso({ tipo: "codigo", factorId: activo.id });
        return;
      }
      // Primera vez: borramos intentos anteriores sin terminar y creamos uno nuevo.
      for (const f of data.all.filter((f) => f.factor_type === "totp" && f.status !== "verified")) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const nuevo = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Agendu administración" });
      if (nuevo.error || !nuevo.data) {
        if (!cancelado) setPaso({ tipo: "error", texto: "No pudimos preparar la verificación. Recargá la página." });
        return;
      }
      if (!cancelado) {
        setPaso({ tipo: "activar", factorId: nuevo.data.id, qr: nuevo.data.totp.qr_code, clave: nuevo.data.totp.secret });
      }
    })();
    return () => {
      cancelado = true;
    };
  }, []);

  async function verificar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (paso.tipo !== "activar" && paso.tipo !== "codigo") return;
    setEnviando(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: paso.factorId, code: codigo.trim() });
    if (error) {
      setError("El código no es correcto o ya venció. Probá con el que muestra ahora la app.");
      setEnviando(false);
      return;
    }
    router.replace("/admin");
    router.refresh();
  }

  if (paso.tipo === "cargando") return <p className="text-suave">Cargando…</p>;
  if (paso.tipo === "error") {
    return (
      <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
        {paso.texto}
      </p>
    );
  }

  return (
    <form onSubmit={verificar} className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">
        {paso.tipo === "activar" ? "Activá la verificación en dos pasos" : "Código de verificación"}
      </h1>

      {paso.tipo === "activar" ? (
        <>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed">
            <li>Abrí Google Authenticator (o Microsoft Authenticator) en tu celular.</li>
            <li>Tocá «+» y elegí «Escanear un código QR».</li>
            <li>Escaneá este código y escribí abajo los 6 números que aparecen.</li>
          </ol>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={paso.qr} alt="Código QR para la app de verificación" className="mx-auto size-48 rounded-xl bg-white p-2" />
          <details className="text-sm text-suave">
            <summary className="cursor-pointer">¿No podés escanearlo?</summary>
            <p className="mt-2">
              En la app elegí «Ingresar una clave» y escribí esta: <code className="break-all font-mono">{paso.clave}</code>
            </p>
          </details>
        </>
      ) : (
        <p className="text-sm text-suave">Escribí los 6 números que muestra la app del celular.</p>
      )}

      <label htmlFor="codigo" className="sr-only">
        Código de 6 números
      </label>
      <input
        id="codigo"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        required
        value={codigo}
        onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
        className="h-14 w-full rounded-xl border border-linea bg-superficie text-center font-mono text-2xl tracking-[0.4em] outline-none focus:border-acento focus:ring-2 focus:ring-acento-claro"
      />
      <button
        type="submit"
        disabled={enviando || codigo.length !== 6}
        className="h-12 rounded-2xl bg-acento font-semibold text-white transition hover:bg-acento-hover disabled:opacity-50"
      >
        {enviando ? "Verificando…" : paso.tipo === "activar" ? "Activar" : "Entrar"}
      </button>
      {error && (
        <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}
    </form>
  );
}