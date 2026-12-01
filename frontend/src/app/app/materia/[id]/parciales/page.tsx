import { Suspense } from "react";
import { cargarMateria } from "@/lib/datos/materia";
import { accesoAMateria } from "@/lib/datos/acceso";
import TrabaMateria from "@/components/TrabaMateria";
import { obtenerParciales } from "@/lib/datos/parciales";
import Parciales from "./Parciales";

// Pestaña Parciales: notas de cada parcial y si va regularizando o promocionando.
export default function ParcialesPage({ params }: { params: Promise<{ id: string }> }) {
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
    return <TrabaMateria materiaId={id} seccion="parciales" elegidas={elegidas} quedan={quedan} />;
  }

  const inicial = await obtenerParciales(usuarioId, id);
  return <Parciales materiaId={id} inicial={inicial} />;
}