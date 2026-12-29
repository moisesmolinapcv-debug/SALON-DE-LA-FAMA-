import type { Metadata } from "next";
import { Suspense } from "react";
import { RetoEntrada } from "./RetoEntrada";

const TITULO = "Te retaron · Salón de la Fama";
const IMAGEN = { url: "/opengraph-image.jpg", width: 1200, height: 630, alt: "Salón de la Fama: trivia de la pelota venezolana" };
const DESCRIPCION = "Un amigo te reta a superar su marca en el reto del día de la trivia de la pelota venezolana.";
export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  openGraph: { type: "website", siteName: "Salón de la Fama", locale: "es_VE", title: TITULO, description: DESCRIPCION, images: [IMAGEN] },
  twitter: { card: "summary_large_image", title: TITULO, description: DESCRIPCION, images: [IMAGEN.url] },
};

export default function RetoPage() {
  return (
    <main className="mx-auto w-full max-w-md">
      <Suspense fallback={null}>
        <RetoEntrada />
      </Suspense>
    </main>
  );
}
