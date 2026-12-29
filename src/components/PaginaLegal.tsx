import Link from "next/link";
import { ParleySticker } from "@/components/ParleySticker";

export const CORREO_CONTACTO = "pcvmercadeo@gmail.com";
const FECHA_LEGAL = "16 de octubre de 2026";

export function PaginaLegal({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pb-16" style={{ paddingTop: "calc(var(--safe-top) + 16px)" }}>
      <Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold uppercase tracking-wider text-cream-dim">
        ‹ Salas
      </Link>
      <h1 className="t-marquee t-marquee-shadow mt-3 text-[28px] text-cream">{titulo}</h1>
      <p className="t-stat mt-1 text-sm text-cream-dim">Última actualización: {FECHA_LEGAL}</p>
      <div className="mt-5 space-y-5 text-[15px] leading-relaxed text-cream [&_h2]:t-plaque [&_h2]:mb-1 [&_h2]:text-lg [&_h2]:font-extrabold [&_h2]:text-gold-bright [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </div>
      <p className="mt-10 text-center text-[13px] text-cream-dim/80">
        Un proyecto de{" "}
        <a href="https://parley.la" target="_blank" rel="noopener noreferrer" className="underline">
          <ParleySticker />
        </a>
      </p>
    </main>
  );
}
