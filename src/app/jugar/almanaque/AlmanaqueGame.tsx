"use client";

import { ReportButton } from "@/components/ReportButton";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import items from "@/content/almanaque.json";
import { EmptyBank, ModeHeader, ModeScreen, Plaque } from "@/components/ModeShell";
import type { ModeResult } from "@/components/ShareCard";
import { bloqueDelDia, diaDeSemilla } from "@/lib/calendario";
import { almanaqueRuns } from "@/lib/scoring";
import { YearSlider } from "@/components/YearSlider";
import { ALMANAQUE_SEGUNDOS, almanaqueRange } from "@/lib/almanaque";
import { playBat, playStrike } from "@/lib/sound";

type Event = { id: string; prompt: string; date: string };
const EVENTS = items as Event[];
const PER_GAME = 5;
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function dateText(date: string) {
  const [y, m, d] = date.split("-");
  return m && d ? `${Number(d)} de ${MONTHS[Number(m) - 1]} de ${y}` : y;
}

export function AlmanaqueGame({ seed, onFinish }: { seed: string; onFinish: (r: ModeResult) => void }) {
  const picks = useMemo(() => bloqueDelDia(EVENTS, PER_GAME, diaDeSemilla(seed), "almanaque"), [seed]);
  const [i, setI] = useState(0);
  const [guess, setGuess] = useState<number | null>(null); // null = aún no mueve la cinta
  const [revealed, setRevealed] = useState<{ runs: number; diff: number | null; tiempo?: boolean } | null>(null);
  const [timeLeft, setTimeLeft] = useState(ALMANAQUE_SEGUNDOS);
  const reduced = useReducedMotion();
  const [total, setTotal] = useState(0);
  const [marks, setMarks] = useState<string[]>([]);
  const { min, max, start } = useMemo(() => almanaqueRange(EVENTS.map((e) => Number(e.date.slice(0, 4))), new Date().getFullYear()), []);
  const valid = guess !== null;

  const ev = picks[i];
  const real = ev ? Number(ev.date.slice(0, 4)) : 0;

  function submit() {
    if (!valid || revealed) return;
    const runs = almanaqueRuns(guess!, real);
    if (runs >= 2) playBat();
    else playStrike();
    setRevealed({ runs, diff: Math.abs(guess! - real) });
    setTotal((t) => t + runs);
    setMarks((m) => [...m, runs === 3 ? "🟩" : runs >= 1 ? "🟨" : "🟥"]);
  }

  // Cada suceso tiene su propio reloj: arranca al aparecer y se detiene al revelar la respuesta
  const hayPregunta = picks.length > 0;
  useEffect(() => {
    if (!hayPregunta || revealed) return;
    const deadline = Date.now() + ALMANAQUE_SEGUNDOS * 1000;
    const tick = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setTimeLeft(left);
      if (left === 0) {
        window.clearInterval(tick);
        agotar();
      }
    }, 250);
    return () => window.clearInterval(tick);
    // agotar solo usa valores que no cambian durante un suceso
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, hayPregunta, !!revealed]);

  /** Se acabó el tiempo: 0 carreras, se muestra la fecha real y se pasa solo al siguiente suceso. */
  function agotar() {
    playStrike();
    setRevealed({ runs: 0, diff: null, tiempo: true });
    setMarks((m) => [...m, "⏱️"]);
  }
  useEffect(() => {
    if (!revealed?.tiempo) return;
    const t = window.setTimeout(next, 3200);
    return () => window.clearTimeout(t);
    // next se recrea en cada vuelta; el aviso solo se programa una vez por suceso
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed, i]);

  function next() {
    if (!revealed) return;
    if (i + 1 >= picks.length) {
      const all = [...marks];
      onFinish({
        title: total >= 30 ? "¡Memoria de museo!" : "Fin del inning",
        script: "las fechas de la pelota",
        runs: total,
        stats: [{ label: "Sucesos", value: `${picks.length}` }],
        grid: all.join(""),
        summary: `${total} carreras en ${picks.length} sucesos`,
      });
      return;
    }
    setI(i + 1);
    setGuess(null);
    setRevealed(null);
    setTimeLeft(ALMANAQUE_SEGUNDOS);
  }

  if (!ev) return <EmptyBank title="El Almanaque" />;

  return (
    <ModeScreen>
      <ModeHeader title="El Almanaque" />
      <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label="Marcador">
        <div className="score-tile flex flex-col items-center py-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">Suceso</span>
          <span className="t-stat text-[22px] font-bold leading-none text-cream">{i + 1}/{picks.length}</span>
        </div>
        <div className="score-tile flex flex-col items-center py-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">Carreras</span>
          <span className="t-stat text-[22px] font-bold leading-none text-cream">{String(total).padStart(2, "0")}</span>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2" role="timer" aria-label={`Tiempo para este suceso: ${timeLeft} segundos`}>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-navy-700">
          <div className={`h-full transition-[width] duration-300 ease-linear ${timeLeft <= 15 ? "bg-strike" : "bg-gold-bright"}`} style={{ width: `${(timeLeft / ALMANAQUE_SEGUNDOS) * 100}%` }} />
        </div>
        <span className={`t-stat w-10 text-right text-lg font-bold ${timeLeft <= 15 ? "text-strike" : "text-cream"}`}>{timeLeft}</span>
      </div>

      <Plaque eyebrow="¿En qué año ocurrió?">
        <h1 className="t-plaque plaque-engraved mt-2 text-center text-[19px] font-extrabold leading-snug [text-wrap:balance]" aria-live="polite">
          {ev.prompt}
        </h1>
      </Plaque>

      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <YearSlider id="anio" value={guess ?? start} min={min} max={max} disabled={!!revealed} onChange={setGuess} />
        {!valid && !revealed && <p className="mt-2 text-center text-[14px] text-cream-dim">Desliza la pelota por la cinta para elegir el año.</p>}
        {!revealed && (
          <button type="submit" disabled={!valid} className="t-marquee mt-3 min-h-14 w-full rounded-xl bg-gold-bright text-[17px] text-ink shadow-lg disabled:opacity-40">
            Confirmar año
          </button>
        )}
      </form>

      {revealed && (
        <div className="mt-4 text-center" role="status">
          <p className="t-marquee text-3xl text-gold-bright">{dateText(ev.date)}</p>
          <p className="mt-1 text-[16px] font-semibold text-cream">
            {revealed.tiempo
              ? "Se acabó el tiempo · 0 carreras"
              : `${revealed.diff === 0 ? "¡Exacto!" : `Te separan ${revealed.diff} ${revealed.diff === 1 ? "año" : "años"}`} · ${revealed.runs} carreras`}
          </p>
          <button onClick={next} className="t-marquee mt-4 min-h-14 w-full rounded-xl bg-gold-bright text-[17px] text-ink shadow-lg">
            {i + 1 >= picks.length ? "Ver mi carta" : "Siguiente suceso"}
          </button>
        </div>
      )}
      <AnimatePresence>
        {revealed?.tiempo && (
          <motion.div
            key="timeout"
            role="alert"
            aria-label="Time out"
            className="pointer-events-none fixed inset-0 z-40 grid place-items-center bg-ink/55"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              initial={reduced ? { opacity: 0 } : { scale: 2.6, rotate: -18, opacity: 0 }}
              animate={reduced ? { opacity: 1 } : { scale: 1, rotate: -9, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 15 }}
              className="t-marquee rounded-xl border-[6px] border-strike px-6 py-3 text-[52px] leading-none tracking-wider text-strike shadow-[0_0_40px_rgba(200,40,40,0.5)]"
            >
              TIME OUT
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <ReportButton modo="almanaque" item={ev.id} />
    </ModeScreen>
  );
}
