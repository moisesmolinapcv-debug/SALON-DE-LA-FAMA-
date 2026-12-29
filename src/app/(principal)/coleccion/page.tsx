import type { Metadata } from "next";
import { ColeccionVista } from "./ColeccionVista";

export const metadata: Metadata = { title: "Tu colección · Salón de la Fama" };

export default function ColeccionPage() {
  return <ColeccionVista />;
}
