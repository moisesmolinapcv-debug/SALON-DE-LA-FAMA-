"use client";

import { ReportButton } from "@/components/ReportButton";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useRef, useState } from "react";
import data from "@/content/mas-o-menos.json";
import { EmptyBank, ModeHeader, ModeScreen, Plaque } from "@/components/ModeShell";
import type { ModeResult } from "@/components/ShareCard";
import { diaDeSemilla } from "@/lib/calendario";
import { duelosDelDia, hitsLabel, MAX_OUTS, type StatItem } from "@/lib/mas-o-menos";
import { playBat, playStrike } from "@/lib/sound";

const ITEMS = data as StatItem[];
const LABELS: Record<string, string> = {
  hits: "hits",
  jonrones: "jonrones",
  carreras_impulsadas: "carreras impulsadas",
  carreras_anotadas: "carreras anotadas",
  bases_robadas: "bases robadas",
  promedio: "promedio de bateo",
  victorias: "victorias",
  ponches: "ponches",
  juegos_salvados: "juegos salvados",
  efectividad: "efectividad",
  juegos: "juegos",
};

const fmt = (stat: string, v: number) => (stat === "promedio" ? v.toFixed(3).replace(/^0/, "") : stat === "efectividad" ? v.toFixed(2) : v.toLocaleString("es-VE"));
const scopeText = (i: StatItem) => {
  if (i.scope === "carrera") return "en su carrera en la LVBP";
  if (/^(round\s*robin|todos\s*contra\s*todos|comod[ií]n|playoff)/i.test(i.scope)) return `en el ${i.scope}`;
  return `en la ${i.scope}`;
};

export function MasOMenosGame({ seed, onFinish }: { seed: string; onFinish: (r: ModeResult) => void }) {
  const duels = useMemo(() => duelosDelDia(ITEMS, diaDeSemilla(seed)), [seed]);
  const [i, setI] = useState(0);
  const [hits, setHits] = useState(0);
  const [outs, setOuts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [picked, setPicked] = useState<"a" | "b" | null>(null);
  const [marks, setMarks] = useState<string[]>([]);
  const busy = useRef(false);

  if (duels.length === 0) return <EmptyBank title="Más o Menos" />;
  const duel = duels[i];

  function finish(finalHits: number, finalOuts: number, finalBest: number, finalMarks: string[]) {
    const cleared = finalOuts < MAX_OUTS;
    onFinish({
      title: cleared ? "¡Lote completo!" : "¡Tres outs!",
      script: cleared ? "sin quemarte" : "se acabó el turno",
      runs: finalHits,
      stats: [
        { label: "Aciertos", value: String(finalHits) },
        { label: "Mejor racha", value: String(finalBest) },
      ],
      grid: finalMarks.join(""),
      summary: hitsLabel(finalHits),
    });
  }

  function pick(side: "a" | "b") {
    if (picked || busy.current) return;
    busy.current = true;
    setPicked(side);
    const ok = side === duel.winner;
    if (ok) playBat();
    else playStrike();
    const nextHits = hits + (ok ? 1 : 0);
    const nextOuts = outs + (ok ? 0 : 1);
    const nextStreak = ok ? streak + 1 : 0;
    const nextBest = Math.max(best, nextStreak);
    const nextMarks = [...marks, ok ? "🟩" : "🟥"];
    setTimeout(() => {
      busy.current = false;
      if (nextOuts >= MAX_OUTS || i + 1 >= duels.length) {
        finish(nextHits, nextOuts, nextBest, nextMarks);
      } else {
        setHits(nextHits);
        setOuts(nextOuts);
        setStreak(nextStreak);
        setBest(nextBest);
        setMarks(nextMarks);
        setPicked(null);
        setI(i + 1);
      }
    }, 1500);
  }

  const label = LABELS[duel.a.stat] ?? duel.a.stat;
  const card = (side: "a" | "b") => {
    const it = duel[side];
    const shown = picked !== null;
    const isWinner = duel.winner === side;
    return (
      <button
        onClick={() => pick(side)}
        disabled={shown}
        className={`vitrine flex min-h-32 flex-col items-center justify-center gap-1 px-3 py-4 text-center disabled:cursor-default ${
          shown ? (isWinner ? "ring-4 ring-hit" : picked === side ? "ring-4 ring-strike" : "opacity-60") : ""
        }`}
      >
        <span className="t-plaque text-[19px] font-extrabold leading-tight text-cream [text-wrap:balance]">{it.player}</span>
        <span className="t-stat text-4xl font-bold text-gold-bright" aria-live="polite">
          {shown ? fmt(it.stat, it.value) : "?"}
        </span>
        {shown && it.until && it.scope === "carrera" && <span className="text-[12px] text-cream-dim">hasta {it.until}</span>}
      </button>
    );
  };

  return (
    <ModeScreen>
      <ModeHeader title="Más o Menos" />
      <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Marcador">
        <div className="score-tile flex flex-col items-center py-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">Aciertos</span>
          <span className="t-stat text-[22px] font-bold leading-none text-cream">{String(hits).padStart(2, "0")}</span>
        </div>
        <div className="score-tile flex flex-col items-center py-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">Duelo</span>
          <span className="t-stat text-[22px] font-bold leading-none text-cream">{i + 1}/{duels.length}</span>
        </div>
        <div className="score-tile flex flex-col items-center justify-center py-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">Outs</span>
          <div className="mt-1 flex gap-1.5" role="img" aria-label={outs === 1 ? "1 out" : `${outs} outs`}>
            {Array.from({ length: MAX_OUTS }).map((_, k) => (
              <span key={k} className={`h-3.5 w-3.5 rounded-full border-2 ${k < outs ? "border-strike bg-strike" : "border-cream/40"}`} />
            ))}
          </div>
        </div>
      </div>

      <Plaque eyebrow="¿Quién tuvo más?">
        <AnimatePresence mode="popLayout">
          <motion.h1
            key={i}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="t-plaque plaque-engraved mt-2 text-center text-[19px] font-extrabold leading-snug [text-wrap:balance]"
          >
            {label[0].toUpperCase() + label.slice(1)} {scopeText(duel.a)}
          </motion.h1>
        </AnimatePresence>
      </Plaque>

      <div className="mt-4 grid gap-3">
        {card("a")}
        <p className="t-marquee text-center text-xl text-gold-bright" aria-hidden>vs</p>
        {card("b")}
      </div>
      <p className="sr-only" role="status">
        {picked ? (picked === duel.winner ? "¡Hit! Acertaste." : "¡Strike! Fallaste.") : ""}
      </p>
      <ReportButton modo="mas-o-menos" item={`${duel.a.id}|${duel.b.id}`} />
    </ModeScreen>
  );
}
