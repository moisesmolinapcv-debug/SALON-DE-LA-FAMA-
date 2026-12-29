"use client";

import { ReportButton } from "@/components/ReportButton";
import { useMemo, useRef, useState } from "react";
import items from "@/content/quien-es.json";
import names from "@/content/jugadores.json";
import { EmptyBank, ModeHeader, ModeScreen, Plaque } from "@/components/ModeShell";
import type { ModeResult } from "@/components/ShareCard";
import { bloqueDelDia, diaDeSemilla } from "@/lib/calendario";
import { CLUES, quienEsGuess, quienEsNextClue, quienEsStart, suggest, type QuienEsItem } from "@/lib/quien-es";
import { MAX_OUTS } from "@/lib/scoring";
import { desbloquearPlaca } from "@/lib/progreso";
import { playBat, playStrike } from "@/lib/sound";

const ITEMS = items as QuienEsItem[];
const NAMES = names as string[];

export function QuienEsGame({ seed, onFinish }: { seed: string; onFinish: (r: ModeResult) => void }) {
  const item = useMemo(() => (ITEMS.length ? bloqueDelDia(ITEMS, 1, diaDeSemilla(seed), "quien-es")[0] : null), [seed]);
  const [state, setState] = useState(quienEsStart);
  const [text, setText] = useState("");
  const [miss, setMiss] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  if (!item) return <EmptyBank title="¿Quién es el pelotero?" />;
  const it: QuienEsItem = item;
  const options = suggest(NAMES, text);

  function finish(s: typeof state) {
    onFinish({
      title: s.won ? "¡Lo reconociste!" : "¡Tres outs!",
      script: s.won ? `era ${it.answer}` : `era ${it.answer}`,
      runs: s.runs,
      stats: [{ label: "Pistas", value: `${s.cluesShown}/${CLUES}` }],
      grid: "🔎".repeat(s.cluesShown) + (s.won ? "✅" : "❌"),
      summary: s.won ? `Con ${s.cluesShown} ${s.cluesShown === 1 ? "pista" : "pistas"} · ${s.runs} carreras` : "Se quedó sin adivinar",
      spoiler: true, // el guion dice quién era: no va en la imagen que se comparte
      reveal: { title: `Todo sobre ${it.answer}`, lines: it.clues },
    });
  }

  function guess(value: string) {
    if (state.done || !value.trim()) return;
    const next = quienEsGuess(state, it, value);
    setText("");
    if (next.won) {
      desbloquearPlaca(it.id);
      playBat();
    } else playStrike();
    setMiss(!next.won);
    setState(next);
    if (next.done) setTimeout(() => finish(next), 1400);
  }

  function clue() {
    setState((s) => quienEsNextClue(s));
    input.current?.focus();
  }

  return (
    <ModeScreen>
      <ModeHeader title="¿Quién es?" />
      <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Marcador">
        <div className="score-tile flex flex-col items-center py-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">Pistas</span>
          <span className="t-stat text-[22px] font-bold leading-none text-cream">{state.cluesShown}/{CLUES}</span>
        </div>
        <div className="score-tile flex flex-col items-center py-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">Valor</span>
          <span className="t-stat text-[22px] font-bold leading-none text-cream">{7 - state.cluesShown}</span>
        </div>
        <div className="score-tile flex flex-col items-center justify-center py-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">Outs</span>
          <div className="mt-1 flex gap-1.5" role="img" aria-label={state.wrong === 1 ? "1 out" : `${state.wrong} outs`}>
            {Array.from({ length: MAX_OUTS }).map((_, k) => (
              <span key={k} className={`h-3.5 w-3.5 rounded-full border-2 ${k < state.wrong ? "border-strike bg-strike" : "border-cream/40"}`} />
            ))}
          </div>
        </div>
      </div>

      <Plaque eyebrow="Pistas">
        <ol className="mt-3 grid gap-2.5">
          {(state.done ? it.clues : it.clues.slice(0, state.cluesShown)).map((c, k) => (
            <li key={k} className="flex gap-3 text-[17px] font-semibold leading-snug text-ink">
              <span className="t-marquee mt-0.5 text-gold-deep">{k + 1}</span>
              <span>{c}</span>
            </li>
          ))}
        </ol>
        {state.done && (
          <p className="t-marquee mt-4 text-center text-2xl text-ink">
            {state.won ? "¡Era " : "Era "}
            {it.answer}
            {state.won ? "!" : ""}
          </p>
        )}
      </Plaque>

      {!state.done && (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            guess(text);
          }}
        >
          <label htmlFor="nombre" className="sr-only">Nombre del pelotero</label>
          <input
            id="nombre"
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="send"
            placeholder="Escribe su nombre"
            className="ticket min-h-14 w-full px-4 text-[18px] font-semibold text-ink placeholder:text-ink/50"
          />
          {options.length > 0 && (
            <ul className="mt-2 grid gap-1.5" aria-label="Sugerencias">
              {options.map((n) => (
                <li key={n}>
                  <button type="button" onClick={() => guess(n)} className="vitrine min-h-11 w-full px-4 text-left text-[17px] font-semibold text-cream">
                    {n}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {miss && <p className="mt-2 text-center text-[14px] font-semibold text-strike" role="status">No es. ¡Out!</p>}
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button type="submit" className="t-marquee min-h-14 rounded-xl bg-gold-bright text-[17px] text-ink shadow-lg">Adivinar</button>
            <button type="button" onClick={clue} disabled={state.cluesShown >= CLUES} className="min-h-14 rounded-xl border-2 border-gold-bright/60 text-[16px] font-semibold uppercase tracking-wider text-gold-bright disabled:opacity-40">
              Otra pista
            </button>
          </div>
        </form>
      )}
      <ReportButton modo="quien-es" item={it.id} />
    </ModeScreen>
  );
}
