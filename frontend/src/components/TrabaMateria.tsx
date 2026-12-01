"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { elegirMateriaLibre } from "@/app/app/acciones";

// Lo que ve un alumno con el plan gratis en Tareas, Parciales o Fechas de una materia que no eligió.
export default function TrabaMateria({
  materiaId,
  seccion,
  elegidas,
  quedan,
}: {
  materiaId: string;
  seccion: string; // "tareas", "parciales" o "fechas"
  elegidas: string[]; // nombres de las materias que ya eligió este cuatrimestre
  quedan: number; // lugares libres (0 si ya eligió las 2)
}) {
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  function usarAca() {
    setError(null);
    iniciar(async () => {
      const resultado = await elegirMateriaLibre(materiaId);
      if (resultado?.error) setError(resultado.error);
    });
  }

  const regla = (
    <>
      Con el plan gratis usás tareas, parciales y fechas en <strong>2 materias por cuatrimestre</strong>, las que vos
      elijas.
    </>
  );

  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-superficie p-5 shadow-sm">
      <div className="flex flex-col gap-2">
        <span className="self-start rounded-full bg-acento-claro px-2.5 py-1 text-xs font-bold text-acento-hover">
          Plan gratis
        </span>
        {quedan === 0 ? (
          <p>
            {regla} Este cuatrimestre elegiste <strong>{elegidas.join(" y ")}</strong>. En el próximo vas a poder elegir
            otras.
          </p>
        ) : elegidas.length > 0 ? (
          <p>
            {regla} Ya elegiste <strong>{elegidas[0]}</strong> y te queda 1 lugar. ¿Querés usar {seccion} en esta?
          </p>
        ) : (
          <p>
            {regla} ¿Querés usar {seccion} en esta?
          </p>
        )}
      </div>

      {quedan > 0 && (
        <>
          <button
            type="button"
            onClick={usarAca}
            disabled={guardando}
            className="h-12 rounded-2xl border border-acento font-semibold text-acento transition hover:bg-acento-claro disabled:opacity-50"
          >
            {guardando ? "Guardando…" : "Usarlo en esta materia"}
          </button>
          <p className="-mt-2 text-xs text-suave">Una vez elegida, queda hasta el próximo cuatrimestre.</p>
        </>
      )}

      <Link
        href="/app/planes"
        className="flex h-12 items-center justify-center rounded-2xl bg-acento font-semibold text-white transition hover:bg-acento-hover"
      >
        Usarlo en todas mis materias
      </Link>

      {error && (
        <p role="alert" className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}
    </section>
  );
}