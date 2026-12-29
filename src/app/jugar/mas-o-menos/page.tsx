import type { Metadata } from "next";
import { MasOMenosRunner } from "./MasOMenosRunner";

export const metadata: Metadata = { title: "Más o Menos · Reto del día · Salón de la Fama" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-md">
      <MasOMenosRunner />
    </main>
  );
}
