import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "Cuenta borrada · Agendu",
  robots: { index: false, follow: false },
};

// Adonde va el alumno después de borrar su cuenta.
export default function CuentaBorradaPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo tamano={56} conNombre />
      <h1 className="text-2xl font-bold">Tu cuenta fue borrada</h1>
      <p className="text-suave">
        Borramos tu cuenta, tus datos y tus archivos. Gracias por haber usado Agendu. Si algún día querés volver, podés
        crear una cuenta nueva cuando quieras.
      </p>
      <Link href="/" className="font-semibold text-acento hover:underline">
        Ir al inicio
      </Link>
    </main>
  );
}