"use client";

import Link from "next/link";
import { useState } from "react";
import { Pantalla } from "@/components/Pantalla";
import items from "@/content/quien-es.json";
import { useStored } from "@/lib/daily-store";
import { CLAVE_PROGRESO, leerProgreso } from "@/lib/progreso";

type Ficha = { id: string; answer: string; clues: string[] };
const FICHAS = items as Ficha[];

/** Placas de peloteros: se ganan al reconocerlos en ¿Quién es? (F4a). Solo muestran datos publicados. */
export function ColeccionVista() {
  const progreso = leerProgreso(useStored(CLAVE_PROGRESO));
  const [abierta, setAbierta] = useState<string | null>(null);
  const ganadas = FICHAS.filter((f) => progreso.placas.includes(f.id));
  const actual = FICHAS.find((f) => f.id === abierta && progreso.placas.includes(f.id));

  return (
    <>
      <Pantalla className="mx-auto w-full max-w-md px-4 pb-28" style={{ paddingTop: "calc(var(--safe-top) + 16px)" }}>
        <header className="text-center">
          <p className="t-script text-2xl text-gold-bright">placas de la fama</p>
          <h1 className="t-marquee t-marquee-shadow text-[30px] text-cream">Tu colección</h1>
          <p className="t-stat mt-1 text-[15px] font-semibold uppercase tracking-widest text-cream-dim">
            {ganadas.length} de {FICHAS.length} placas
          </p>
          <p className="mt-2 text-[14px] text-cream-dim">Reconoce al pelotero en ¿Quién es? para ganar su placa.</p>
        </header>

        <ul className="mt-6 grid grid-cols-2 gap-3">
          {FICHAS.map((f) => {
            const ganada = progreso.placas.includes(f.id);
            return (
              <li key={f.id}>
                <button
                  type="button"
                  disabled={!ganada}
                  onClick={() => setAbierta(f.id)}
                  aria-label={ganada ? `Placa de ${f.answer}` : "Placa bloqueada"}
                  className={`flex min-h-24 w-full flex-col items-center justify-center rounded-xl border-2 px-3 py-3 text-center ${
                    ganada ? "border-gold-bright/70 bg-cream text-ink shadow-lg" : "border-cream/15 bg-navy-900/60 text-cream-dim"
                  }`}
                >
                  {ganada ? (
                    <>
                      <span className="t-script text-[15px] text-gold-deep">Placa</span>
                      <span className="t-marquee text-[15px] leading-tight [text-wrap:balance]">{f.answer}</span>
                    </>
                  ) : (
                    <span className="t-marquee text-3xl opacity-50" aria-hidden>?</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        {actual && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-ink/80 px-5" role="dialog" aria-modal="true" aria-label={`Placa de ${actual.answer}`} onClick={() => setAbierta(null)}>
            <section className="plaque relative w-full max-w-sm px-6 pb-5 pt-5" onClick={(e) => e.stopPropagation()}>
              <p className="t-plaque plaque-engraved text-center text-[12px] font-extrabold">Placa de la fama</p>
              <h2 className="t-marquee plaque-engraved mt-1 text-center text-[26px] [text-wrap:balance]">{actual.answer}</h2>
              <ol className="mt-3 grid gap-1.5 text-[15px] font-semibold leading-snug text-ink">
                {actual.clues.map((c, k) => (
                  <li key={k} className="flex gap-2">
                    <span className="t-marquee text-gold-deep">{k + 1}</span>
                    <span>{c}</span>
                  </li>
                ))}
              </ol>
              <button type="button" onClick={() => setAbierta(null)} className="t-marquee mt-4 min-h-12 w-full rounded-xl bg-gold-bright text-[16px] text-ink">
                Cerrar
              </button>
            </section>
          </div>
        )}

        <Link href="/" className="mt-8 grid min-h-12 place-items-center text-[15px] font-semibold uppercase tracking-wider text-cream-dim">
          Volver a las salas
        </Link>
      </Pantalla>
    </>
  );
}
