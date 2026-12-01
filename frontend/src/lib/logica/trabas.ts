// Plan gratis y plan completo: qué puede usar cada alumno.
// La base de datos controla los mismos límites (022_plan_gratis.sql); acá está la lógica para la pantalla.
// Funciones puras: no leen la base ni la pantalla, así se pueden probar solas.

export type Plan = "gratis" | "completo";

export const ARCHIVOS_GRATIS = 7;
export const MATERIAS_GRATIS = 2; // por cuatrimestre

// Lo que venga de la base: si no dice "completo", es gratis.
export function planDe(valor: unknown): Plan {
  return valor === "completo" ? "completo" : "gratis";
}

// El cuatrimestre de una fecha (AAAA-MM-DD): de enero a julio es el 1, de agosto a diciembre el 2.
export function periodoDe(fecha: string): string {
  const [anio, mes] = fecha.split("-").map(Number);
  return `${anio}-${mes <= 7 ? 1 : 2}`;
}

export type Acceso =
  | { tipo: "completo" } // plan completo: todo
  | { tipo: "libre" } // plan gratis y es una de sus materias elegidas
  | { tipo: "elegir"; quedan: number } // plan gratis y todavía le quedan lugares
  | { tipo: "bloqueada" }; // plan gratis y ya eligió sus materias (otras)

// ¿Puede usar tareas, parciales y fechas en esta materia?
// "libres" son las materias que eligió en este cuatrimestre.
export function accesoMateria(datos: { plan: Plan; libres: string[] }, materiaId: string): Acceso {
  if (datos.plan === "completo") return { tipo: "completo" };
  if (datos.libres.includes(materiaId)) return { tipo: "libre" };
  const quedan = MATERIAS_GRATIS - datos.libres.length;
  if (quedan > 0) return { tipo: "elegir", quedan };
  return { tipo: "bloqueada" };
}