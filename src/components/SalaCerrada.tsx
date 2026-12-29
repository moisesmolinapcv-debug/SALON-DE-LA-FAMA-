import Link from "next/link";
import { BottomNav } from "./BottomNav";

// Sala en construcción: placa de museo para lo que llega en fases posteriores.
export function SalaCerrada({ title, script, fase, active }: { title: string; script: string; fase: string; active: string }) {
  return (
    <>
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-center px-4 pb-28" style={{ paddingTop: "var(--safe-top)" }}>
        <section className="plaque relative px-6 py-8 text-center">
          <span className="rivet left-2.5 top-2.5" />
          <span className="rivet right-2.5 top-2.5" />
          <span className="rivet bottom-2.5 left-2.5" />
          <span className="rivet bottom-2.5 right-2.5" />
          <p className="t-plaque plaque-engraved text-[12px] font-extrabold">{fase === "404" ? "Error 404" : `Sala en preparación · ${fase}`}</p>
          <h1 className="t-marquee plaque-engraved mt-2 text-[30px] [text-wrap:balance]">{title}</h1>
          <p className="t-script plaque-engraved mt-1 text-2xl">{script}</p>
        </section>
        <Link href="/" className="mt-6 grid min-h-12 place-items-center rounded-xl border-2 border-gold-bright/60 font-semibold uppercase tracking-wider text-gold-bright">
          Volver a las salas
        </Link>
      </main>
      <BottomNav active={active} />
    </>
  );
}
