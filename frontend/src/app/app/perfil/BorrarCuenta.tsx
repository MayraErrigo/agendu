"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { borrarMiCuenta } from "./acciones";

// "Borrar mi cuenta": antes hay que confirmar que sos vos.
// Con mail: tu contraseña. Con Google: volver a entrar con Google (y después confirmar acá).
export default function BorrarCuenta({ conContrasena }: { conContrasena: boolean }) {
  // Si volvemos de confirmar con Google, la dirección trae ?borrar=1 y el aviso se abre solo.
  const vuelveDeGoogle = useSearchParams().get("borrar") === "1";
  const [abierto, setAbierto] = useState(vuelveDeGoogle);
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [borrando, iniciar] = useTransition();

  function borrar() {
    setError(null);
    iniciar(async () => {
      const resultado = await borrarMiCuenta(conContrasena ? contrasena : undefined);
      if (resultado?.error) setError(resultado.error);
    });
  }

  async function confirmarConGoogle() {
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/app/perfil?borrar=1")}`,
        queryParams: { prompt: "select_account" },
      },
    });
    if (error) setError("No pudimos conectar con Google. Probá de nuevo.");
  }

  function cerrar() {
    setAbierto(false);
    setContrasena("");
    setError(null);
  }

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="self-center py-2 text-sm font-semibold text-error hover:underline"
      >
        Borrar mi cuenta
      </button>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-error-claro p-5 text-error">
      <h2 className="font-bold">Borrar mi cuenta</h2>
      <p className="text-sm leading-relaxed">
        Se van a borrar <strong>para siempre</strong> tu cuenta, tu avance, tus notas, tareas, fechas, parciales y todos
        tus archivos. <strong>No se puede deshacer.</strong>
      </p>

      {conContrasena ? (
        <>
          <label htmlFor="contrasena-borrado" className="text-sm font-semibold">
            Para confirmar que sos vos, escribí tu contraseña
          </label>
          <input
            id="contrasena-borrado"
            type="password"
            autoComplete="current-password"
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
            className="h-12 rounded-xl border border-error bg-superficie px-4 text-tinta outline-none focus:ring-2 focus:ring-error"
          />
        </>
      ) : vuelveDeGoogle ? (
        <p className="text-sm font-semibold">Ya confirmaste con Google. Si estás segura o seguro, tocá «Borrar todo».</p>
      ) : (
        <p className="text-sm">Para confirmar que sos vos, volvé a entrar con tu cuenta de Google.</p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={cerrar}
          className="h-12 rounded-xl border border-linea bg-superficie font-semibold text-tinta"
        >
          Cancelar
        </button>
        {!conContrasena && !vuelveDeGoogle ? (
          <button
            type="button"
            onClick={confirmarConGoogle}
            className="h-12 rounded-xl bg-error font-semibold text-white"
          >
            Confirmar con Google
          </button>
        ) : (
          <button
            type="button"
            onClick={borrar}
            disabled={borrando || (conContrasena && !contrasena)}
            className="h-12 rounded-xl bg-error font-semibold text-white disabled:opacity-50"
          >
            {borrando ? "Borrando…" : "Borrar todo"}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-superficie px-4 py-3 text-sm">
          {error}
        </p>
      )}
    </section>
  );
}