import { Suspense } from "react";
import { cargarMateria } from "@/lib/datos/materia";
import { accesoAMateria } from "@/lib/datos/acceso";
import TrabaMateria from "@/components/TrabaMateria";
import { fechasDeParciales, obtenerFechas } from "@/lib/datos/fechas";
import { obtenerParciales } from "@/lib/datos/parciales";
import { hoyEnArgentina, separarPorFecha } from "@/lib/logica/fechas";
import Fechas from "./Fechas";

// Pestaña Fechas: entregas, lecciones, evaluaciones y presentaciones, más los parciales.
export default function FechasPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { usuarioId, nombre } = await cargarMateria(id);

  // Plan gratis: solo en las 2 materias que eligió este cuatrimestre.
  const { acceso, elegidas } = await accesoAMateria(usuarioId, id, nombre);
  if (acceso.tipo === "elegir" || acceso.tipo === "bloqueada") {
    const quedan = acceso.tipo === "elegir" ? acceso.quedan : 0;
    return <TrabaMateria materiaId={id} seccion="fechas" elegidas={elegidas} quedan={quedan} />;
  }

  const [fechas, parciales] = await Promise.all([obtenerFechas(usuarioId, id), obtenerParciales(usuarioId, id)]);
  const { proximas, pasadas } = separarPorFecha([...fechas, ...fechasDeParciales(parciales)], hoyEnArgentina());
  return <Fechas materiaId={id} proximas={proximas} pasadas={pasadas} />;
}