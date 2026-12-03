import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";
import { MAIL_CONTACTO, TITULAR_CUIT, TITULAR_NOMBRE } from "@/lib/contacto";
import { ARCHIVOS_GRATIS, MATERIAS_GRATIS } from "@/lib/logica/trabas";

export const metadata: Metadata = {
  title: "Términos y condiciones · Agendu",
};

const ACTUALIZADA = "2 de diciembre de 2026";

// Términos y condiciones: qué es Agendu, qué incluye cada plan, cómo se paga y cómo se da de baja.
export default function TerminosPage() {
  const mail = (
    <a href={`mailto:${MAIL_CONTACTO}`} className="font-semibold text-acento hover:underline">
      {MAIL_CONTACTO}
    </a>
  );

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-8 px-6 pb-16 pt-12">
      <Link href="/" aria-label="Ir a Agendu">
        <Logo tamano={40} conNombre />
      </Link>

      <header className="flex flex-col gap-2">
        <h1 className="text-[28px] font-bold leading-tight tracking-tight">Términos y condiciones</h1>
        <p className="text-sm text-suave">Última actualización: {ACTUALIZADA}</p>
      </header>

      <Seccion titulo="1. Quiénes somos">
        <p>
          Agendu es una app para que estudiantes universitarios organicen su carrera. El plan completo lo presta y lo
          cobra <strong>{TITULAR_NOMBRE}</strong>, CUIT <strong>{TITULAR_CUIT}</strong>. Por cualquier consulta o
          reclamo, escribinos a {mail}.
        </p>
        <p>
          Al crear tu cuenta o usar Agendu, aceptás estos términos. Si no estás de acuerdo, no uses la app.
        </p>
      </Seccion>

      <Seccion titulo="2. Proyecto independiente">
        <p>
          Agendu es una aplicación independiente: no es una aplicación oficial de la Universidad Tecnológica Nacional
          (UTN) ni de la Facultad Regional Córdoba, y no tiene relación con ellas.
        </p>
        <p>
          Los planes de estudio, las materias y las correlativas salen de la oferta académica que publica la facultad y
          de las ordenanzas de la UTN, que son públicas. Podemos cometer errores al cargarlos. Agendu es una ayuda para
          organizarte: <strong>no reemplaza la información oficial</strong> ni los sistemas de la facultad, como
          Autogestión. Antes de inscribirte a una materia o a un final, confirmá lo que necesites con la facultad. Si
          encontrás un error, avisanos desde «Reportar un error en el plan».
        </p>
      </Seccion>

      <Seccion titulo="3. Planes">
        <p>
          <strong>Plan gratis</strong>, sin costo y sin vencimiento: tu plan de estudios, tus correlativas, tu avance y
          tu promedio; tareas, parciales y fechas en {MATERIAS_GRATIS} materias por cuatrimestre (las elegís vos y
          quedan hasta el cuatrimestre siguiente); y hasta {ARCHIVOS_GRATIS} archivos, con 20 MB en total.
        </p>
        <p>
          <strong>Plan completo</strong>, con pago mensual: todo lo del plan gratis, más tareas, parciales y fechas en
          todas tus materias, archivos sin límite de cantidad (hasta 200 MB en total y 25 MB por archivo) y traer tus
          fechas desde el calendario de la UV u otros calendarios.
        </p>
        <p>
          El precio vigente figura en la pantalla Planes de la app y en la página de inicio, en pesos argentinos y con
          los impuestos incluidos.
        </p>
      </Seccion>

      <Seccion titulo="4. Pago y renovación">
        <p>
          El plan completo se paga por mes a través de Mercado Pago y se <strong>renueva solo</strong> cada mes, hasta
          que lo des de baja. No vemos ni guardamos los datos de tu tarjeta: los maneja Mercado Pago. Por cada pago
          recibís la factura correspondiente.
        </p>
        <p>
          Si cambiamos el precio, te avisamos por mail <strong>con al menos 30 días de anticipación</strong>. El nuevo
          precio se aplica desde la renovación siguiente a ese plazo, nunca a un mes que ya pagaste. Si no estás de
          acuerdo, podés darte de baja antes.
        </p>
        <p>
          Si un pago no se puede cobrar, Mercado Pago puede volver a intentarlo. Si finalmente no se cobra, tu cuenta
          pasa al plan gratis: no perdés nada de lo que cargaste.
        </p>
      </Seccion>

      <Seccion titulo="5. Baja">
        <p>
          Podés dar de baja el plan completo <strong>cuando quieras, desde la app</strong> (Perfil), sin trámites ni
          llamados. No se te vuelve a cobrar. Seguís teniendo el plan completo hasta el final del mes que ya pagaste, y
          después tu cuenta pasa al plan gratis.
        </p>
        <p>
          Al pasar al plan gratis no se borra nada: tus tareas, fechas, notas y archivos quedan guardados. Solo vale el
          límite del plan gratis para cargar cosas nuevas. Fuera del caso del punto 6, no devolvemos la parte que falta
          de un mes ya empezado.
        </p>
      </Seccion>

      <Seccion titulo="6. Derecho de arrepentimiento">
        <p>
          Dentro de los <strong>10 días corridos</strong> desde que contrataste el plan completo, podés arrepentirte y
          te devolvemos todo lo que pagaste, sin costo y sin tener que explicar por qué (artículo 34 de la Ley 24.240).
          Lo pedís desde el{" "}
          <Link href="/arrepentimiento" className="font-semibold text-acento hover:underline">
            botón de arrepentimiento
          </Link>
          , sin iniciar sesión.
        </p>
      </Seccion>

      <Seccion titulo="7. Tu cuenta y lo que cargás">
        <ul className="list-disc space-y-1 pl-5">
          <li>Tu cuenta es personal: cuidá tu contraseña y no la compartas.</li>
          <li>
            Lo que cargás y los archivos que subís son tuyos. Los guardamos solo para que puedas usarlos; cómo los
            tratamos lo explica la{" "}
            <Link href="/privacidad" className="font-semibold text-acento hover:underline">
              Política de privacidad
            </Link>
            .
          </li>
          <li>
            No podés subir contenido ilegal, programas o archivos dañinos, ni material de otras personas sin tener
            permiso para hacerlo. Si lo hacés, podemos borrarlo y suspender tu cuenta.
          </li>
          <li>No podés intentar acceder a datos de otros usuarios ni usar la app de forma que la perjudique.</li>
          <li>
            Podés borrar tu cuenta cuando quieras desde Perfil → Borrar mi cuenta. Se borra en el momento, con todo lo
            que cargaste y tus archivos, y no se puede deshacer.
          </li>
           </ul>
      </Seccion>

      <Seccion titulo="8. Funcionamiento del servicio">
        <p>
          Hacemos todo lo posible para que Agendu funcione bien y tus datos estén seguros, pero puede haber
          interrupciones o errores. Te recomendamos guardar una copia de los archivos importantes.
        </p>
        <p>
          Si alguna vez Agendu deja de funcionar, te vamos a avisar con anticipación para que puedas descargar tus
          archivos, y no se te va a cobrar más.
        </p>
      </Seccion>

      <Seccion titulo="9. Cambios en estos términos">
        <p>
          Si cambiamos algo importante, lo avisamos en la app o por mail antes de que se aplique. La fecha de arriba
          indica la última actualización.
        </p>
      </Seccion>

      <Seccion titulo="10. Ley aplicable">
        <p>
          Estos términos se rigen por las leyes de la República Argentina. Ante cualquier conflicto intervienen los
          tribunales ordinarios de la ciudad de Córdoba, sin perjuicio de los derechos que te da la Ley 24.240 de
          Defensa del Consumidor, incluido el de reclamar en los tribunales de tu domicilio.
        </p>
        <p className="text-sm text-suave">
          También podés hacer reclamos ante la autoridad de Defensa del Consumidor de tu jurisdicción o en Ventanilla
          Federal de Defensa del Consumidor (argentina.gob.ar/produccion/defensadelconsumidor).
        </p>
      </Seccion>

      <Link href="/" className="text-sm font-semibold text-acento hover:underline">
        ← Volver a Agendu
      </Link>
    </main>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 leading-relaxed">
      <h2 className="text-lg font-bold">{titulo}</h2>
      {children}
    </section>
  );
}