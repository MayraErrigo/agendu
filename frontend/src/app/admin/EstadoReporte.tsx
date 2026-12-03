"use client";

import { useState, useTransition } from "react";
import { cambiarEstadoReporte } from "./acciones";

type Estado = "pendiente" | "incorporado" | "descartado";

// Botones para cambiar el estado de un reporte u opinión.
// En las opiniones, "incorporado" se muestra como "leída".
export default function EstadoReporte({ id, estado, esOpinion }: { id: string; estado: Estado; esOpinion: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  function cambiar(nuevo: Estado) {
    setError(null);
    iniciar(async () => {
      const resultado = await cambiarEstadoReporte(id, nuevo);
      if (resultado?.error) setError(resultado.error);
    });
  }

  const boton = "h-9 rounded-lg px-3 text-sm font-semibold disabled:opacity-50";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {estado === "pendiente" ? (
        esOpinion ? (
          <button type="button" disabled={guardando} onClick={() => cambiar("incorporado")} className={`${boton} bg-acento text-white`}>
            Marcar leída
          </button>
        ) : (
          <>
            <button type="button" disabled={guardando} onClick={() => cambiar("incorporado")} className={`${boton} bg-acento text-white`}>
              Incorporado
            </button>
            <button type="button" disabled={guardando} onClick={() => cambiar("descartado")} className={`${boton} border border-linea`}>
              Descartar
            </button>
          </>
        )
      ) : (
        <button
          type="button"
          disabled={guardando}
          onClick={() => cambiar("pendiente")}
          className="text-sm font-semibold text-acento hover:underline"
        >
          Volver a pendiente
        </button>
      )}
      {error && (
        <p role="alert" className="w-full text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}