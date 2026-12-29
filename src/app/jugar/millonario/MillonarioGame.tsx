"use client";

import { ReportButton } from "@/components/ReportButton";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { dailyLabel } from "@/lib/daily";
import { AccionesResultado, RetoBanner } from "@/components/AccionesResultado";
import { CierreDelDia } from "@/components/CierreDelDia";
import { PremioBanner } from "@/components/PremioBanner";
import { levelForStep, STEPS, type Ladder, type Question } from "@/lib/millonario";
import { MAX_OUTS, MILLONARIO_LADDER, MILLONARIO_SAFE_STEPS, millonarioSafeRuns } from "@/lib/scoring";
import { isMuted, playBat, playOrgan, playStrike, setMuted } from "@/lib/sound";

const SECONDS = 30;
const REVEAL_MS = 1400;
const LETTERS = ["A", "B", "C", "D"];

type Phase = "asking" | "revealed" | "over";
export type Mark = "hit" | "strike";
export type LibreInfo = { numero: number; total: number };
export type Modo = "diario" | "libre";
export type Ending = "out" | "retiro" | "gloria";
export type Resultado = { ending: Ending; runs: number; stepsCleared: number; marks: Mark[]; segundos?: number; at?: number };

const muteListeners = new Set<() => void>();
function subscribeMute(cb: () => void) {
  muteListeners.add(cb);
  return () => muteListeners.delete(cb);
}

export function MillonarioGame({ game, modo, onFinish, onReplay, libreInfo }: { game: Ladder; modo: Modo; onFinish?: (r: Resultado) => void; onReplay?: () => void; libreInfo?: LibreInfo }) {
  const [step, setStep] = useState(0); // escalón actual, 0..14
  const [question, setQuestion] = useState<Question>(game.ladder[0]);
  const bullpenRef = useRef<Question[][]>(game.bullpen.map((l) => l.slice()));
  const [bullpenLeft, setBullpenLeft] = useState(game.bullpen[0].length);
  const [outs, setOuts] = useState(0);
  const [runs, setRuns] = useState(0);
  const [phase, setPhase] = useState<Phase>("asking");
  const [picked, setPicked] = useState<number | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [timeLeft, setTimeLeft] = useState(SECONDS);
  const [hidden, setHidden] = useState<number[]>([]);
  const [tribuna, setTribuna] = useState<number[] | null>(null);
  const [used, setUsed] = useState({ fifty: false, tribuna: false, cambio: false });
  const [ending, setEnding] = useState<Ending | null>(null);
  const muted = useSyncExternalStore(subscribeMute, isMuted, () => false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const pending = useRef<ReturnType<typeof setTimeout>[]>([]);
  const resolving = useRef(false); // evita resolver dos veces la misma pregunta

  // Al salir del juego se cancelan los sonidos y transiciones pendientes
  useEffect(
    () => () => {
      pending.current.forEach(clearTimeout);
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );

  const later = (fn: () => void, ms: number) => {
    pending.current.push(setTimeout(fn, ms));
  };
  const stopClock = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  const nextQuestion = useCallback((nextStep: number, retry: boolean) => {
    setHidden([]);
    setTribuna(null);
    setPicked(null);
    setTimeLeft(SECONDS);
    resolving.current = false;
    // Tras un out (o un cambio de lanzador) se repite el escalón con otra pregunta del mismo nivel
    const pool = bullpenRef.current[levelForStep(nextStep) - 1];
    const q = retry ? pool.shift() : undefined;
    setBullpenLeft(pool.length);
    setQuestion(q ?? game.ladder[nextStep]);
    setPhase("asking");
  }, [game]);

  const resolve = useCallback(
    (choice: number | null) => {
      if (resolving.current) return;
      resolving.current = true;
      stopClock();
      setPicked(choice);
      setPhase("revealed");
      const correct = choice === question.answer;
      if (correct) {
        playBat();
        const newRuns = MILLONARIO_LADDER[step];
        setRuns(newRuns);
        setMarks((m) => [...m, "hit"]);
        if (MILLONARIO_SAFE_STEPS.includes(step + 1)) later(playOrgan, 350);
        later(() => {
          if (step === STEPS - 1) {
            playOrgan();
            setEnding("gloria");
            setPhase("over");
          } else {
            setStep(step + 1);
            nextQuestion(step + 1, false);
          }
        }, REVEAL_MS);
      } else {
        playStrike();
        const newOuts = outs + 1;
        setOuts(newOuts);
        setMarks((m) => [...m, "strike"]);
        later(() => {
          if (newOuts >= MAX_OUTS) {
            setRuns(millonarioSafeRuns(step));
            setEnding("out");
            setPhase("over");
          } else {
            nextQuestion(step, true);
          }
        }, REVEAL_MS);
      }
    },
    [question, step, outs, nextQuestion],
  );

  // Reloj de 30 segundos; al agotarse cuenta como strike
  const resolveRef = useRef(resolve);
  useEffect(() => {
    resolveRef.current = resolve;
  }, [resolve]);

  useEffect(() => {
    if (phase !== "asking") return;
    const deadline = Date.now() + SECONDS * 1000;
    timer.current = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setTimeLeft(left);
      if (left === 0) resolveRef.current(null);
    }, 250);
    return stopClock;
  }, [phase, question]);

  function takeFifty() {
    if (used.fifty || phase !== "asking") return;
    const wrong = [0, 1, 2, 3].filter((i) => i !== question.answer).sort(() => Math.random() - 0.5);
    const gone = wrong.slice(0, 2);
    setHidden(gone);
    // Si la tribuna ya habló, sus porcentajes se reparten entre las opciones que quedan
    if (tribuna) {
      const kept = tribuna.map((v, i) => (gone.includes(i) ? 0 : v));
      const total = kept.reduce((a, b) => a + b, 0) || 1;
      const scaled = kept.map((v) => Math.round((v / total) * 100));
      scaled[question.answer] += 100 - scaled.reduce((a, b) => a + b, 0);
      setTribuna(scaled);
    }
    setUsed((u) => ({ ...u, fifty: true }));
  }

  function takeTribuna() {
    if (used.tribuna || phase !== "asking") return;
    // Estimación de muestra: aún no hay respuestas reales de la comunidad (PLAN §3.2)
    const pct = [0, 0, 0, 0];
    pct[question.answer] = 45 + Math.floor(Math.random() * 25);
    let left = 100 - pct[question.answer];
    const others = [0, 1, 2, 3].filter((i) => i !== question.answer && !hidden.includes(i));
    others.forEach((i, k) => {
      const v = k === others.length - 1 ? left : Math.floor(Math.random() * left * 0.7);
      pct[i] = v;
      left -= v;
    });
    setTribuna(pct);
    setUsed((u) => ({ ...u, tribuna: true }));
  }

  function takeCambio() {
    if (used.cambio || phase !== "asking" || bullpenLeft === 0) return;
    setUsed((u) => ({ ...u, cambio: true }));
    nextQuestion(step, true);
  }

  function retirarse() {
    if (phase !== "asking" || resolving.current) return;
    resolving.current = true;
    stopClock();
    setEnding("retiro");
    setPhase("over");
  }

  // Avisa una sola vez al terminar (para guardar el reto del día)
  const finished = useRef(false);
  useEffect(() => {
    if (phase !== "over" || !ending || finished.current) return;
    finished.current = true;
    onFinish?.({ ending, runs, stepsCleared: marks.filter((m) => m === "hit").length, marks });
  }, [phase, ending, runs, marks, onFinish]);

  function toggleMute() {
    setMuted(!muted);
    muteListeners.forEach((l) => l());
  }

  if (phase === "over" && ending) {
    return <ResultCard modo={modo} onReplay={onReplay} libreInfo={libreInfo} ending={ending} runs={runs} stepsCleared={marks.filter((m) => m === "hit").length} marks={marks} />;
  }

  const correctShown = phase === "revealed";
  const lastMark = marks[marks.length - 1];

  return (
    <div
      className="flex min-h-[100dvh] flex-col px-4"
      style={{ paddingTop: "calc(var(--safe-top) + 10px)", paddingBottom: "calc(var(--safe-bottom) + 24px)" }}
    >
      {/* Encabezado */}
      <div className="flex items-center justify-between">
        <Link href="/" className="flex min-h-11 items-center gap-1 text-sm font-semibold uppercase tracking-wider text-cream-dim">
          <span aria-hidden>‹</span> Salas
        </Link>
        <p className="t-marquee text-[15px] text-gold-bright">El Millonario</p>
        <button onClick={toggleMute} className="grid min-h-11 min-w-11 place-items-center text-cream-dim" aria-label={muted ? "Activar sonido" : "Silenciar"}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <path d="M4 9v6h4l5 4V5L8 9z" />
            {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" />}
          </svg>
        </button>
      </div>

      {/* Marcador manual */}
      <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Marcador">
        <ScoreTile label="Escalón" value={`${String(step + 1).padStart(2, "0")}/15`} />
        <ScoreTile label="Carreras" value={String(runs).padStart(4, "0")} />
        <div className="score-tile flex flex-col items-center justify-center py-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">Outs</span>
          <div className="mt-1 flex gap-1.5" role="img" aria-label={outs === 1 ? "1 out" : `${outs} outs`}>
            {Array.from({ length: MAX_OUTS }).map((_, i) => (
              <span key={i} className={`h-3.5 w-3.5 rounded-full border-2 ${i < outs ? "border-strike bg-strike" : "border-cream/40"}`} />
            ))}
          </div>
        </div>
      </div>

      {/* Escalera de 15 bases */}
      <ol className="mt-3 flex justify-between px-1" aria-label="Escalera">
        {MILLONARIO_LADDER.map((v, i) => {
          const safe = MILLONARIO_SAFE_STEPS.includes(i + 1);
          const done = i < step;
          const current = i === step;
          return (
            <li key={v} className="flex flex-col items-center" aria-current={current ? "step" : undefined}>
              <span
                className={`block h-3.5 w-3.5 rotate-45 border-2 transition-colors ${
                  done ? "border-gold-bright bg-gold-bright" : current ? "border-flag-yellow bg-flag-yellow/30" : safe ? "border-gold" : "border-cream/25"
                }`}
              />
              <span className={`mt-1 text-[9px] leading-none ${safe ? "text-gold-bright" : "text-transparent"}`}>★</span>
            </li>
          );
        })}
      </ol>

      {/* Reloj */}
      <div className="mt-1 flex items-center gap-2">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-navy-700">
          <motion.div
            className={`h-full ${timeLeft <= 8 ? "bg-strike" : "bg-gold-bright"}`}
            animate={{ width: `${(timeLeft / SECONDS) * 100}%` }}
            transition={{ ease: "linear", duration: 0.9 }}
          />
        </div>
        <span className={`t-stat w-7 text-right text-lg font-bold ${timeLeft <= 8 ? "text-strike" : "text-cream"}`} aria-live="off">
          {timeLeft}
        </span>
      </div>

      {/* Pregunta en placa de bronce */}
      <motion.section
        key={question.id}
        initial={{ opacity: 0, rotateX: -35, y: -10 }}
        animate={{ opacity: 1, rotateX: 0, y: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 22 }}
        style={{ transformPerspective: 800 }}
        className="plaque relative mt-3 px-5 py-5"
      >
        <span className="rivet left-2 top-2" />
        <span className="rivet right-2 top-2" />
        <span className="rivet bottom-2 left-2" />
        <span className="rivet bottom-2 right-2" />
        <p className="t-plaque plaque-engraved text-center text-[12px] font-extrabold">
          Escalón {step + 1} · {MILLONARIO_LADDER[step]} carreras
        </p>
        <h1 className="t-plaque plaque-engraved mt-2 text-center text-[19px] font-extrabold leading-snug [text-wrap:balance]" aria-live="polite">
          {question.prompt}
        </h1>
      </motion.section>

      {/* Opciones: boletos de taquilla */}
      <ul className="mt-4 grid gap-2.5">
        {question.options.map((opt, i) => {
          const isHidden = hidden.includes(i);
          const isAnswer = i === question.answer;
          const isPicked = i === picked;
          let state = "";
          if (correctShown && isAnswer) state = "bg-hit";
          else if (correctShown && isPicked) state = "bg-strike";
          return (
            <li key={`${question.id}-${i}`}>
              <motion.button
                initial={{ opacity: 0, x: i % 2 ? 30 : -30 }}
                animate={{ opacity: isHidden ? 0.18 : 1, x: 0 }}
                transition={{ delay: 0.05 * i }}
                whileTap={{ scale: 0.97 }}
                disabled={phase !== "asking" || isHidden}
                onClick={() => resolve(i)}
                className={`ticket flex min-h-14 w-full items-stretch text-left disabled:cursor-default ${state}`}
              >
                <span className="ticket-stub t-marquee grid w-12 shrink-0 place-items-center text-lg text-gold-deep">
                  <span>
                    <span className="sr-only">Opción </span>
                    {LETTERS[i]}
                    <span className="sr-only">: </span>
                  </span>
                </span>
                <span className="flex flex-1 items-center justify-between gap-2 px-4 py-2.5 text-[18px] font-semibold leading-tight">
                  {opt}
                  {tribuna && !isHidden && (
                    <span className="t-stat text-sm font-bold text-gold-deep">
                      <span className="sr-only">, tribuna </span>
                      {tribuna[i]}%
                    </span>
                  )}
                </span>
              </motion.button>
            </li>
          );
        })}
      </ul>
      {tribuna && <p className="mt-1.5 text-center text-[12px] text-cream-dim">Tribuna: estimación de muestra</p>}

      {/* Comodines */}
      <div className="mt-auto pt-5">
        <div className="grid grid-cols-4 gap-2">
          <Lifeline label="50/50" sub="Quita 2" used={used.fifty} locked={phase !== "asking"} onClick={takeFifty} />
          <Lifeline label="Tribuna" sub="Pregúntale" used={used.tribuna} locked={phase !== "asking"} onClick={takeTribuna} />
          <Lifeline label="Cambio" sub="de lanzador" used={used.cambio} locked={phase !== "asking"} onClick={takeCambio} />
          <button
            onClick={retirarse}
            disabled={phase !== "asking"}
            className="flex min-h-16 flex-col items-center justify-center rounded-xl border border-cream/25 text-cream-dim disabled:opacity-40"
          >
            <span className="text-[15px] font-bold uppercase">Retirarse</span>{" "}
            <span className="text-[11px]">
              con {runs}
              <span className="sr-only"> carreras</span>
            </span>
          </button>
        </div>
      </div>

      <div className="flex justify-center"><ReportButton modo="millonario" item={question.id} /></div>

      {/* Sello de jugada */}
      <AnimatePresence>
        {phase === "revealed" && lastMark && (
          <motion.div
            key={marks.length}
            initial={{ scale: 2.4, opacity: 0, rotate: -18 }}
            animate={{ scale: 1, opacity: 1, rotate: -10 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 320, damping: 16 }}
            className="pointer-events-none fixed inset-x-0 top-[38%] z-50 flex justify-center"
            role="status"
          >
            <span
              className={`t-marquee rounded-xl border-[5px] bg-navy-950/85 px-6 py-2 text-5xl ${
                lastMark === "hit" ? "border-hit text-hit" : "border-strike text-strike"
              }`}
            >
              {lastMark === "hit" ? "¡Hit!" : "¡Strike!"}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ScoreTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="score-tile flex flex-col items-center justify-center py-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">{label}</span>
      <span className="t-stat text-[22px] font-bold leading-none text-cream">{value}</span>
    </div>
  );
}

export function Lifeline({ label, sub, used, locked, onClick }: { label: string; sub: string; used: boolean; locked: boolean; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={used || locked}
      className={`relative flex min-h-16 flex-col items-center justify-center rounded-xl border-2 transition ${
        used ? "border-cream/15 text-cream/30" : locked ? "border-gold-bright/30 bg-navy-800 text-gold-bright/40" : "border-gold-bright/70 bg-navy-800 text-gold-bright shadow-[inset_0_0_0_3px_rgba(14,27,49,1),inset_0_0_0_4px_rgba(216,183,120,0.35)]"
      }`}
    >
      <span className="sr-only">Comodín </span>
      <span className="t-stat text-[17px] font-bold uppercase leading-none">{label}</span>{" "}
      <span className="text-[11px] uppercase tracking-wide">{sub}</span>
      {used && <span className="sr-only">, usado</span>}
      {used && <span className="absolute inset-x-2 top-1/2 h-0.5 -rotate-12 bg-strike/70" aria-hidden />}
    </button>
  );
}

export function ResultCard({ modo, ending, runs, stepsCleared, marks, onReplay, libreInfo }: Resultado & { modo: Modo; onReplay?: () => void; libreInfo?: LibreInfo }) {
  const title = ending === "gloria" ? "¡Al Salón de la Fama!" : ending === "retiro" ? "Retiro con honores" : "¡Tres outs!";
  const script = ending === "gloria" ? "escalera completa" : ending === "retiro" ? "te llevas lo ganado" : "se acabó el inning";
  const date = useMemo(() => dailyLabel(), []);
  const grid = marks.map((m) => (m === "hit" ? "🟩" : "🟥")).join("");
  const text = `⚾ Salón de la Fama · El Millonario\n${modo === "diario" ? `Reto del ${date}` : "Juego libre"}\n${grid}\nEscalón ${stepsCleared}/15 · ${runs} carreras`;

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
          <p className="t-stat text-[11px] font-semibold tracking-[0.2em] text-gold-bright">TU CARTA · {date.toUpperCase()}</p>
          <p className="t-script mt-3 text-2xl text-gold-bright">{script}</p>
          <h1 className="t-marquee t-marquee-shadow mt-1 text-[30px] text-cream [text-wrap:balance]">{title}</h1>
          <div className="mx-auto mt-4 h-px w-2/3 bg-gold/60" />
          <dl className="mt-4 grid grid-cols-2 gap-2 text-left">
            <div className="rounded-lg bg-navy-950/60 px-3 py-2">
              <dt className="text-[11px] uppercase tracking-widest text-cream-dim">Carreras</dt>
              <dd className="t-stat text-3xl font-bold text-gold-bright">{runs}</dd>
            </div>
            <div className="rounded-lg bg-navy-950/60 px-3 py-2">
              <dt className="text-[11px] uppercase tracking-widest text-cream-dim">Escalón</dt>
              <dd className="t-stat text-3xl font-bold text-cream">{stepsCleared}/15</dd>
            </div>
          </dl>
          <p className="mt-4 text-xl tracking-[0.15em]" role="img" aria-label={`Resumen de jugadas: ${plural(marks.filter((m) => m === "hit").length, "hit", "hits")} y ${plural(marks.filter((m) => m === "strike").length, "strike", "strikes")}`}>{grid || "—"}</p>
        </div>
      </motion.div>

      <p className="mt-4 text-center text-[13px] text-cream-dim">
        {modo === "diario" ? "Reto del día: la misma escalera para todos." : `Juego libre${libreInfo ? ` ${libreInfo.numero} de ${libreInfo.total}` : ""}: no cuenta para el ranking.`}
      </p>

      <RetoBanner modeId="millonario" runs={runs} />
      <PremioBanner modeId="millonario" runs={runs} modo={modo} />

      {modo === "diario" && <CierreDelDia modeId="millonario" />}

      <div className="mt-5 grid w-full gap-3">
        <AccionesResultado
          modeId="millonario"
          modeTitle="El Millonario"
          modo={modo}
          texto={text}
          runs={runs}
          imagen={{ modo: `EL MILLONARIO · ${modo === "diario" ? date : "JUEGO LIBRE"}`.toUpperCase(), guion: script, titulo: title, carreras: runs, statNombre: "Escalón", statValor: `${stepsCleared}/15`, rejilla: grid }}
        />
        {onReplay ? (
          <button onClick={onReplay} className="min-h-12 rounded-xl border-2 border-cream/25 text-[16px] font-semibold uppercase tracking-wider text-cream">
            Jugar otra vez
          </button>
        ) : modo === "libre" ? (
          <Link href="/jugar/millonario" className="grid min-h-12 place-items-center rounded-xl border-2 border-cream/25 text-[16px] font-semibold uppercase tracking-wider text-cream">
            Ir al reto del día
          </Link>
        ) : null}
        <Link href="/" className="grid min-h-12 place-items-center text-[15px] font-semibold uppercase tracking-wider text-cream-dim">
          Volver a las salas
        </Link>
      </div>
    </div>
  );
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}
