// ¿Quién es el pelotero? (PLAN §3.2, modo 3)
import { MAX_OUTS, quienEsRuns } from "@/lib/scoring";
import { matchesAnswer } from "@/lib/text";

export type QuienEsItem = {
  id: string;
  answer: string;
  accepted: string[];
  clues: string[]; // 6 pistas, de la más difícil a la más fácil
};

export const CLUES = 6;

export type QuienEsState = {
  cluesShown: number; // 1..6
  wrong: number; // intentos fallidos
  done: boolean;
  won: boolean;
  runs: number;
};

export const quienEsStart = (): QuienEsState => ({ cluesShown: 1, wrong: 0, done: false, won: false, runs: 0 });

/** Un intento. Un fallo cuenta como out; con MAX_OUTS fallos termina sin carreras. */
export function quienEsGuess(state: QuienEsState, item: QuienEsItem, input: string): QuienEsState {
  if (state.done) return state;
  if (matchesAnswer(input, item.answer, item.accepted)) {
    return { ...state, done: true, won: true, runs: quienEsRuns(state.cluesShown) };
  }
  const wrong = state.wrong + 1;
  return { ...state, wrong, done: wrong >= MAX_OUTS };
}

/** Pedir la siguiente pista. Con las 6 a la vista ya no hay más. */
export function quienEsNextClue(state: QuienEsState): QuienEsState {
  if (state.done || state.cluesShown >= CLUES) return state;
  return { ...state, cluesShown: state.cluesShown + 1 };
}

/** Sugerencias de autocompletado: nombres que contienen lo escrito (mínimo 2 letras). */
import { normalize } from "@/lib/text";
export function suggest(names: readonly string[], input: string, limit = 5): string[] {
  const n = normalize(input);
  if (n.length < 2) return [];
  return names.filter((x) => normalize(x).includes(n)).slice(0, limit);
}
