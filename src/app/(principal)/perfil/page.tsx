import type { Metadata } from "next";
import { PerfilVista } from "./PerfilVista";

export const metadata: Metadata = { title: "Tu perfil · Salón de la Fama" };

export default function PerfilPage() {
  return <PerfilVista />;
}
