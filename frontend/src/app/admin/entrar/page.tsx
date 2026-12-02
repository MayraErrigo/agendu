import type { Metadata } from "next";
import FormularioAdmin from "./FormularioAdmin";

export const metadata: Metadata = {
  title: "Administración · Agendu",
  robots: { index: false, follow: false },
};

// Entrada al panel de administración: mail y contraseña (después pide el código del celular).
export default function EntrarAdminPage() {
  return <FormularioAdmin />;
}