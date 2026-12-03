// "15 de enero de 2027", en hora de Argentina.
export function fechaLarga(valor: string | null | undefined): string | null {
  if (!valor) return null;
  return new Date(valor).toLocaleDateString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}