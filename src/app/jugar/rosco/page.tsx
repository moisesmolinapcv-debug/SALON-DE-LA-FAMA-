import type { Metadata } from "next";
import { RoscoRunner } from "./RoscoRunner";

export const metadata: Metadata = { title: "Rosco del Diamante · Reto del día · Salón de la Fama" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-md">
      <RoscoRunner />
    </main>
  );
}
