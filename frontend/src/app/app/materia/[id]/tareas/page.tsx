import { Suspense } from "react";
import { cargarMateria } from "@/lib/datos/materia";
import { accesoAMateria } from "@/lib/datos/acceso";
import TrabaMateria from "@/components/TrabaMateria";
import { obtenerTareas } from "@/lib/datos/tareas";
import Tareas from "./Tareas";

// Pestaña Tareas: lo que el alumno tiene que hacer en esta materia.
export default function TareasPage({ params }: { params: Promise<{ id: string }> }) {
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
    return <TrabaMateria materiaId={id} seccion="tareas" elegidas={elegidas} quedan={quedan} />;
  }

  const tareas = await obtenerTareas(usuarioId, id);
  return <Tareas materiaId={id} tareas={tareas} />;
}