"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Logo from "@/components/Logo";

const campo =
  "h-12 w-full rounded-xl border border-linea bg-superficie px-4 outline-none focus:border-acento focus:ring-2 focus:ring-acento-claro";

export default function FormularioAdmin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function entrar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setCargando(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      // El mismo mensaje para todo: no le contamos a nadie si el mail existe o no.
      setError(error.message.toLowerCase().includes("rate limit")
        ? "Hiciste muchos intentos seguidos. Esperá unos minutos."
        : "No pudimos iniciar sesión. Revisá el mail y la contraseña.");
      setCargando(false);
      return;
    }
    router.replace("/admin/verificar");
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 px-6 py-12">
      <div className="flex flex-col items-center gap-3 text-center">
        <Logo tamano={48} conNombre />
        <h1 className="text-xl font-bold">Administración</h1>
      </div>
      <form onSubmit={entrar} className="flex flex-col gap-3">
        <label htmlFor="email" className="text-sm font-semibold">
          Mail
        </label>
        <input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={campo} />
        <label htmlFor="password" className="text-sm font-semibold">
          Contraseña
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={campo}
        />
        <button
          type="submit"
          disabled={cargando}
          className="mt-2 h-12 rounded-2xl bg-acento font-semibold text-white transition hover:bg-acento-hover disabled:opacity-50"
        >
          {cargando ? "Entrando…" : "Entrar"}
        </button>
        {error && (
          <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
            {error}
          </p>
        )}
      </form>
    </main>
  );
}