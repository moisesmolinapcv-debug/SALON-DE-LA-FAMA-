// Rosco del Diamante (PLAN §3.2, modo 4): de la A a la Z contra el reloj
import { matchesLoose } from "@/lib/text";

export type RoscoLetter = {
  letter: string;
  kind: "empieza" | "contiene";
  clue: string;
  answer: string;
  accepted: string[];
};

export type LetterStatus = "pending" | "hit" | "miss" | "passed";

export const ROSCO_SECONDS = 200;

export type RoscoState = {
  statuses: LetterStatus[];
  current: number; // índice de la letra en juego
};

export const roscoStart = (letters: readonly RoscoLetter[]): RoscoState => ({
  statuses: letters.map(() => "pending"),
  current: 0,
});

/** Siguiente letra sin resolver, dando la vuelta al rosco; -1 si ya no queda ninguna. */
function nextOpen(statuses: readonly LetterStatus[], from: number): number {
  const n = statuses.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (statuses[i] === "pending" || statuses[i] === "passed") return i;
  }
  return -1;
}

export const roscoDone = (s: RoscoState) => s.current === -1;

export function roscoAnswer(s: RoscoState, letters: readonly RoscoLetter[], input: string): RoscoState {
  if (roscoDone(s)) return s;
  const ok = matchesLoose(input, letters[s.current].answer, letters[s.current].accepted);
  const statuses = s.statuses.slice();
  statuses[s.current] = ok ? "hit" : "miss";
  return { statuses, current: nextOpen(statuses, s.current) };
}

/** "¡Base por bolas!": se pasa la letra y vuelve más tarde. */
export function roscoPass(s: RoscoState): RoscoState {
  if (roscoDone(s)) return s;
  const statuses = s.statuses.slice();
  statuses[s.current] = "passed";
  const next = nextOpen(statuses, s.current);
  // Si solo queda la misma letra pasada, se queda ahí
  return { statuses, current: next };
}

export const roscoHits = (s: RoscoState) => s.statuses.filter((x) => x === "hit").length;
