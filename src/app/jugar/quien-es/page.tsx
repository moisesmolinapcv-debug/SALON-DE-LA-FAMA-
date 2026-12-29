import type { Metadata } from "next";
import { QuienEsRunner } from "./QuienEsRunner";

export const metadata: Metadata = { title: "¿Quién es el pelotero? · Reto del día · Salón de la Fama" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-md">
      <QuienEsRunner />
    </main>
  );
}
