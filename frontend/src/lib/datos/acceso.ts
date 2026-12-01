import { obtenerPlan } from "@/lib/datos/suscripcion";
import { accesoMateria, type Acceso } from "@/lib/logica/trabas";

// Para las pestañas Tareas, Parciales y Fechas: ¿el alumno puede usarlas en esta materia?
// Devuelve también los nombres de las materias que ya eligió, para mostrarlos en el aviso.
export async function accesoAMateria(
  usuarioId: string,
  materiaId: string,
  nombres: Map<string, string>
): Promise<{ acceso: Acceso; elegidas: string[] }> {
  const datos = await obtenerPlan(usuarioId);
  return {
    acceso: accesoMateria(datos, materiaId),
    elegidas: datos.libres.map((id) => nombres.get(id) ?? "una materia"),
  };
}