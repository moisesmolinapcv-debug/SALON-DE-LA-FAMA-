import type { Metadata } from "next";
import { AlmanaqueRunner } from "./AlmanaqueRunner";

export const metadata: Metadata = { title: "El Almanaque · Reto del día · Salón de la Fama" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-md">
      <AlmanaqueRunner />
    </main>
  );
}
