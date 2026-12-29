"use client";

import { ReportButton } from "@/components/ReportButton";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import items from "@/content/rosco.json";
import { EmptyBank, ModeHeader, ModeScreen, Plaque } from "@/components/ModeShell";
import type { ModeResult } from "@/components/ShareCard";
import { bloqueDelDia, diaDeSemilla } from "@/lib/calendario";
import {
  ROSCO_SECONDS,
  roscoAnswer,
  roscoDone,
  roscoHits,
  roscoPass,
  roscoStart,
  type LetterStatus,
  type RoscoLetter,
} from "@/lib/rosco";
import { playBat, playStrike } from "@/lib/sound";

type Rosco = { id: string; letters: RoscoLetter[] };
const ROSCOS = items as Rosco[];

const ringColor: Record<LetterStatus, string> = {
  pending: "border-gold-bright/60 bg-navy-800 text-cream",
  passed: "border-flag-yellow bg-flag-yellow/20 text-flag-yellow",
  hit: "border-hit bg-hit text-ink",
  miss: "border-strike bg-strike text-ink",
};
// Tras un error se muestra la respuesta correcta y el reloj se detiene este rato
const PAUSA_REVELACION_MS = 1600;
const statusWord: Record<LetterStatus, string> = { pending: "pendiente", passed: "pasada", hit: "acertada", miss: "fallada" };

export function RoscoGame({ seed, onFinish }: { seed: string; onFinish: (r: ModeResult) => void }) {
  const rosco = useMemo(() => (ROSCOS.length ? bloqueDelDia(ROSCOS, 1, diaDeSemilla(seed), "rosco")[0] : null), [seed]);
  if (!rosco) return <EmptyBank title="Rosco del Diamante" />;
  return <Board rosco={rosco} onFinish={onFinish} />;
}

function Board({ rosco, onFinish }: { rosco: Rosco; onFinish: (r: ModeResult) => void }) {
  const letters = rosco.letters;
  const [state, setState] = useState(() => roscoStart(letters));
  const [text, setText] = useState("");
  const [timeLeft, setTimeLeft] = useState(ROSCO_SECONDS);
  const finished = useRef(false);
  const stateRef = useRef(state);
  const reduced = useReducedMotion();
  const [revelada, setRevelada] = useState<{ k: number; letter: string; answer: string } | null>(null);
  const pausa = useRef(false);

  function end(reason: "tiempo" | "completo") {
    if (finished.current) return;
    finished.current = true;
    const s = stateRef.current;
    const hits = roscoHits(s);
    const fallos = letters.flatMap((l, k) => (s.statuses[k] === "miss" ? [`${l.letter} · ${l.answer}`] : []));
    onFinish({
      title: reason === "tiempo" ? "¡Se acabó el tiempo!" : hits === letters.length ? "¡Rosco perfecto!" : "Rosco completo",
      script: "de la A a la Z",
      runs: hits,
      stats: [{ label: "Letras", value: `${hits}/${letters.length}` }],
      grid: s.statuses.map((x) => (x === "hit" ? "🟩" : x === "miss" ? "🟥" : "⬜")).join(""),
      summary: `${hits} de ${letters.length} letras · ${hits} carreras`,
      reveal: fallos.length ? { title: "Las respuestas que fallaste", lines: fallos } : undefined,
    });
  }

  useEffect(() => {
    let deadline = Date.now() + ROSCO_SECONDS * 1000;
    let ultimo = Date.now();
    const t = setInterval(() => {
      const ahora = Date.now();
      if (pausa.current) deadline += ahora - ultimo; // mientras se ve la respuesta correcta el reloj no corre
      ultimo = ahora;
      const left = Math.max(0, Math.ceil((deadline - ahora) / 1000));
      setTimeLeft(left);
      if (left === 0) end("tiempo");
    }, 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cur = state.current === -1 ? null : letters[state.current];

  function answer() {
    if (!cur || !text.trim() || pausa.current) return;
    const next = roscoAnswer(state, letters, text);
    const fallo = next.statuses[state.current] === "miss";
    if (fallo) playStrike();
    else playBat();
    setText("");
    setState(next);
    stateRef.current = next;
    if (fallo) {
      setRevelada({ k: state.current, letter: cur.letter, answer: cur.answer });
      pausa.current = true;
      setTimeout(() => {
        pausa.current = false;
        setRevelada(null);
      }, PAUSA_REVELACION_MS);
    }
    if (roscoDone(next)) setTimeout(() => end("completo"), fallo ? PAUSA_REVELACION_MS : 800);
  }

  function pass() {
    if (!cur || pausa.current) return;
    setText("");
    const next = roscoPass(state);
    setState(next);
    stateRef.current = next;
  }

  const n = letters.length;
  return (
    <ModeScreen>
      <ModeHeader title="Rosco del Diamante" />
      <div className="mt-2 flex items-center gap-2">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-navy-700">
          <div className={`h-full transition-[width] duration-300 ease-linear ${timeLeft <= 20 ? "bg-strike" : "bg-gold-bright"}`} style={{ width: `${(timeLeft / ROSCO_SECONDS) * 100}%` }} />
        </div>
        <span className={`t-stat w-10 text-right text-lg font-bold ${timeLeft <= 20 ? "text-strike" : "text-cream"}`}>{timeLeft}</span>
      </div>

      <div className="relative mx-auto mt-3 aspect-square w-full max-w-[300px]">
        <ol className="absolute inset-0" aria-label="Rosco">
          {letters.map((l, k) => {
            const a = (k / n) * 2 * Math.PI - Math.PI / 2;
            const st = state.statuses[k];
            return (
              <motion.li
                key={l.letter}
                aria-current={k === state.current ? "step" : undefined}
                className={`absolute grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 text-[14px] font-bold ${ringColor[st]} ${k === state.current ? "scale-125 ring-4 ring-flag-yellow/70" : ""}`}
                style={{ left: `${50 + 44 * Math.cos(a)}%`, top: `${50 + 44 * Math.sin(a)}%` }}
                // La ficha de la letra fallada se voltea como una carta al pasar a rojo
                animate={revelada?.k === k && !reduced ? { rotateY: [0, 360], scale: [1, 1.6, 1] } : { rotateY: 0, scale: 1 }}
                transition={{ duration: 0.8, ease: "easeInOut" }}
              >
                {l.letter}
                <span className="sr-only"> {statusWord[st]}</span>
              </motion.li>
            );
          })}
        </ol>
        <div className="absolute inset-[18%] grid place-items-center text-center">
          <div>
            <p className="t-marquee text-5xl text-gold-bright">{cur?.letter ?? "✓"}</p>
            <p className="t-stat text-sm text-cream-dim">{roscoHits(state)}/{n} aciertos</p>
          </div>
        </div>
      </div>

      {revelada && (
        <motion.div
          key={revelada.k}
          role="status"
          aria-live="assertive"
          initial={reduced ? { opacity: 0 } : { opacity: 0, rotateX: -80, scale: 0.9, transformPerspective: 700 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, rotateX: 0, scale: 1, transformPerspective: 700 }}
          transition={{ type: "spring", stiffness: 220, damping: 18 }}
        >
          <Plaque eyebrow={`Letra ${revelada.letter} · la respuesta era`}>
            <p className="t-marquee mt-2 text-center text-[28px] leading-tight text-ink [text-wrap:balance]">{revelada.answer}</p>
          </Plaque>
        </motion.div>
      )}
      {cur && (
        <>
          {!revelada && (
            <Plaque>
              <p className="t-plaque plaque-engraved text-center text-[18px] font-extrabold leading-snug [text-wrap:balance]" aria-live="polite">
                {cur.clue}
              </p>
            </Plaque>
          )}
          <form
            className="mt-3"
            onSubmit={(e) => {
              e.preventDefault();
              answer();
            }}
          >
            <label htmlFor="resp" className="sr-only">Respuesta</label>
            <input
              id="resp"
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="send"
              placeholder="Tu respuesta"
              className="ticket min-h-14 w-full px-4 text-[18px] font-semibold text-ink placeholder:text-ink/50"
            />
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button type="submit" className="t-marquee min-h-14 rounded-xl bg-gold-bright text-[17px] text-ink shadow-lg">Responder</button>
              <button type="button" onClick={pass} className="min-h-14 rounded-xl border-2 border-gold-bright/60 text-[15px] font-semibold uppercase tracking-wider text-gold-bright">
                ¡Base por bolas!
              </button>
            </div>
          </form>
        </>
      )}
      <ReportButton modo="rosco" item={`${rosco.id}:${cur?.letter ?? ""}`} />
    </ModeScreen>
  );
}
