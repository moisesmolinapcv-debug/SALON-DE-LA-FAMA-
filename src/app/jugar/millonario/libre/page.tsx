import type { Metadata } from "next";
import { MillonarioLoader } from "../MillonarioLoader";

export const metadata: Metadata = { title: "El Millonario · Juego libre · Salón de la Fama" };

export default function MillonarioLibrePage() {
  return (
    <main className="mx-auto w-full max-w-md">
      <MillonarioLoader modo="libre" />
    </main>
  );
}
