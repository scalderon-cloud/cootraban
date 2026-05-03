import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "COOTRABAN – Sistema de Gestión Tecnológica",
  description:
    "Plataforma centralizada para la gestión de TI de COOTRABAN: usuarios, inventario, soporte y métricas ejecutivas.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
