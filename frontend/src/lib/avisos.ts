// Avisos por mail a las administradoras (con Resend). Si no está configurado, no hace nada.
// Nunca frena lo que se está haciendo: si el mail falla, solo queda anotado en los registros de Vercel.
// Variables en Vercel: RESEND_API_KEY y AVISOS_MAIL (la casilla de administración).
export async function avisarAdministradoras(asunto: string, texto: string): Promise<void> {
  const clave = process.env.RESEND_API_KEY;
  const para = process.env.AVISOS_MAIL;
  if (!clave || !para) return;
  try {
    const respuesta = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Agendu <onboarding@resend.dev>",
        to: para.split(",").map((m) => m.trim()).filter(Boolean),
        subject: `[Agendu] ${asunto}`,
        text: `${texto}\n\nPanel: ${process.env.SITIO_URL ?? "https://agendu.vercel.app"}/admin/arrepentimientos`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!respuesta.ok) console.error("aviso por mail:", respuesta.status, await respuesta.text().catch(() => ""));
  } catch (error) {
    console.error("aviso por mail:", error instanceof Error ? error.message : error);
  }
}