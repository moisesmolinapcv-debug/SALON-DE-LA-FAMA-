import type { Metadata } from "next";
import { MillonarioLoader } from "./MillonarioLoader";

export const metadata: Metadata = { title: "El Millonario · Reto del día · Salón de la Fama" };

export default function MillonarioPage() {
  return (
    <main className="mx-auto w-full max-w-md">
      <MillonarioLoader modo="diario" />
    </main>
  );
}
