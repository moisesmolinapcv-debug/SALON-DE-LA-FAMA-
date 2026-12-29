"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useMemo } from "react";
import { AccionesResultado, RetoBanner } from "@/components/AccionesResultado";
import { CierreDelDia } from "@/components/CierreDelDia";
import { PremioBanner } from "@/components/PremioBanner";
import { dailyLabel } from "@/lib/daily";

export type ModeResult = {
  title: string; // "¡Hit!", "Retiro con honores"...
  script: string; // frase corta en cursiva
  runs: number;
  stats: { label: string; value: string }[]; // 1 o 2 recuadros
  grid: string; // emojis sin revelar respuestas
  summary: string; // línea para el texto compartido
  segundos?: number; // duración del reto, para el desempate del ranking
  at?: number; // momento en que terminó (ms), para saber cuál fue el primer modo ganado
  spoiler?: boolean; // el guion revela la respuesta: no va en la imagen que se comparte
  reveal?: { title: string; lines: string[] }; // repaso educativo bajo la carta (¿Quién es?)
};

/** Carta final de los modos con resultado compartible (PLAN §3.1). */
export function ShareCard({
  modeId,
  modeTitle,
  result,
  modo,
  onReplay,
}: {
  modeId: string;
  modeTitle: string;
  result: ModeResult;
  modo: "diario" | "libre";
  onReplay?: () => void;
}) {
  const date = useMemo(() => dailyLabel(), []);
  const etiqueta = modo === "diario" ? `Reto del ${date}` : "Juego libre";
  const text = `⚾ Salón de la Fama · ${modeTitle}\n${etiqueta}\n${result.grid}\n${result.summary}`;
  // El título se achica según su palabra más larga para no desbordar la carta (≈250 px útiles)
  const longest = Math.max(...result.title.split(/\s+/).map((w) => w.length));
  const titleSize = Math.max(18, Math.min(28, Math.floor(250 / (longest * 0.95))));
  const stat = result.stats[0];

  return (
    <div
      className="mx-auto flex min-h-[100dvh] max-w-md flex-col items-center px-4"
      style={{ paddingTop: "calc(var(--safe-top) + 24px)", paddingBottom: "calc(var(--safe-bottom) + 32px)" }}
    >
      <motion.div
        initial={{ rotateY: 180, scale: 0.8, opacity: 0 }}
        animate={{ rotateY: 0, scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 120, damping: 14 }}
        style={{ transformPerspective: 900 }}
        className="w-[78%] max-w-[300px] rounded-[16px] bg-cream p-2 shadow-[0_20px_50px_rgba(0,0,0,0.6)]"
      >
        <div className="relative overflow-hidden rounded-[10px] border-2 border-gold-deep bg-navy-800 px-4 pb-5 pt-4 text-center">
          <p className="t-stat text-[11px] font-semibold tracking-[0.2em] text-gold-bright">
            {modeTitle.toUpperCase()} · {modo === "diario" ? date.toUpperCase() : "JUEGO LIBRE"}
          </p>
          <p className="t-script mt-3 text-2xl text-gold-bright">{result.script}</p>
          <h1 className="t-marquee t-marquee-shadow mt-1 text-cream [overflow-wrap:anywhere] [text-wrap:balance]" style={{ fontSize: titleSize }}>{result.title}</h1>
          <div className="mx-auto mt-4 h-px w-2/3 bg-gold/60" />
          <dl className="mt-4 grid grid-cols-2 gap-2 text-left">
            <div className="rounded-lg bg-navy-950/60 px-3 py-2">
              <dt className="text-[11px] uppercase tracking-widest text-cream-dim">Carreras</dt>
              <dd className="t-stat text-3xl font-bold text-gold-bright">{result.runs}</dd>
            </div>
            {result.stats.slice(0, 1).map((s) => (
              <div key={s.label} className="rounded-lg bg-navy-950/60 px-3 py-2">
                <dt className="text-[11px] uppercase tracking-widest text-cream-dim">{s.label}</dt>
                <dd className="t-stat text-3xl font-bold text-cream">{s.value}</dd>
              </div>
            ))}
          </dl>
          {result.grid && (
            <p className="mt-4 flex flex-wrap justify-center gap-x-1.5 gap-y-1 text-xl" role="img" aria-label="Resumen de jugadas">
              {Array.from(result.grid).map((c, i) => (
                <span key={i} aria-hidden>
                  {c}
                </span>
              ))}
            </p>
          )}
        </div>
      </motion.div>

      <p className="mt-4 text-center text-[13px] text-cream-dim">{modo === "diario" ? "Reto del día: el mismo para todos." : "Juego libre: no cuenta para el ranking."}</p>

      <RetoBanner modeId={modeId} runs={result.runs} />
      <PremioBanner modeId={modeId} runs={result.runs} modo={modo} />

      {result.reveal && (
        <section className="plaque mt-5 w-full px-5 pb-4 pt-3" aria-label={result.reveal.title}>
          <p className="t-plaque plaque-engraved text-center text-[12px] font-extrabold">{result.reveal.title}</p>
          <ol className="mt-2 grid gap-1.5 text-[15px] font-semibold leading-snug text-ink">
            {result.reveal.lines.map((l, k) => (
              <li key={k} className="flex gap-2">
                <span className="t-marquee text-gold-deep">{k + 1}</span>
                <span>{l}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {modo === "diario" && <CierreDelDia modeId={modeId} />}

      <div className="mt-5 grid w-full gap-3">
        <AccionesResultado
          modeId={modeId}
          modeTitle={modeTitle}
          modo={modo}
          texto={text}
          runs={result.runs}
          imagen={{
            modo: `${modeTitle} · ${modo === "diario" ? date : etiqueta}`.toUpperCase(),
            guion: result.spoiler ? null : result.script,
            titulo: result.title,
            carreras: result.runs,
            statNombre: stat?.label ?? "",
            statValor: stat?.value ?? "",
            rejilla: result.grid,
          }}
        />
        {onReplay && (
          <button onClick={onReplay} className="min-h-12 rounded-xl border-2 border-cream/25 text-[16px] font-semibold uppercase tracking-wider text-cream">
            Jugar otra vez
          </button>
        )}
        <Link href="/" className="grid min-h-12 place-items-center text-[15px] font-semibold uppercase tracking-wider text-cream-dim">
          Volver a las salas
        </Link>
      </div>
    </div>
  );
}
