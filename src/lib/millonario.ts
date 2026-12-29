// Arma la escalera de El Millonario con preguntas publicadas (PLAN DE TRABAJO §3.2, modo 1)
import { bloqueDelDia } from "@/lib/calendario";
import { mulberry32, seedFrom, shuffled } from "@/lib/rng";

export type Question = {
  id: string;
  level: number; // 1 a 5
  prompt: string;
  options: string[];
  answer: number;
  basic?: boolean; // pregunta de béisbol general (tema fundamentos)
};

export const STEPS = 15;
/** Tope de preguntas de béisbol general por escalera (Edición Round Robin: ~25% fundamentos, 4 de 15). */
export const MAX_BASIC = 4;

/** Nivel de dificultad del escalón (0..14): tres escalones por nivel. */
export function levelForStep(step: number): number {
  return Math.min(5, Math.floor(step / 3) + 1);
}

export type Ladder = {
  ladder: Question[]; // 15 preguntas, una por escalón
  bullpen: Question[][]; // reservas por nivel (índice nivel - 1) para outs y "Cambio de lanzador"
};

/** Misma semilla, misma escalera: así el reto diario es idéntico para todos. Nunca repite pregunta. */
export function buildLadder(questions: readonly Question[], seed: string): Ladder {
  const rand = mulberry32(seedFrom(seed));
  const byLevel = [1, 2, 3, 4, 5].map((lvl) => shuffled(questions.filter((q) => q.level === lvl), rand));
  const ladder: Question[] = [];
  let basics = 0;
  for (let step = 0; step < STEPS; step++) {
    const list = byLevel[levelForStep(step) - 1];
    // Con el tope de básicas cumplido se salta a la siguiente de LVBP del mismo nivel
    let i = basics >= MAX_BASIC ? list.findIndex((q) => !q.basic) : 0;
    if (i < 0) i = 0;
    const q = list.splice(i, 1)[0];
    if (!q) throw new Error(`Faltan preguntas de nivel ${levelForStep(step)}`);
    if (q.basic) basics++;
    ladder.push(q);
  }
  // Las reservas (outs y "Cambio de lanzador") salen de LVBP; solo si no alcanzan se abre a las básicas
  const bullpen = byLevel.map((l) => {
    const lvbp = l.filter((q) => !q.basic);
    return lvbp.length >= 3 ? lvbp : l;
  });
  return { ladder, bullpen };
}

/** Mínimo de preguntas básicas en un nivel para que ese nivel pueda llevar una en el reto. */
const MIN_BASICAS_NIVEL = 10;

/** Escalones por nivel de dificultad. */
const POR_NIVEL = 3;

/** Preguntas del día en un nivel: 3 de LVBP en orden de calendario y 1 de béisbol general para la ocasión. */
function bloquesDelNivel(questions: readonly Question[], lvl: number, day: string) {
  const delNivel = questions.filter((q) => q.level === lvl);
  return {
    lvbp: bloqueDelDia(delNivel.filter((q) => !q.basic), POR_NIVEL, day, `millonario:${lvl}`),
    basica: bloqueDelDia(delNivel.filter((q) => q.basic), 1, day, `millonario-basica:${lvl}`)[0],
  };
}

/** Niveles que llevan una pregunta de béisbol general ese día (como máximo MAX_BASIC). */
function nivelesConBasica(questions: readonly Question[], day: string): Set<number> {
  // Solo los niveles con banco de básicas suficiente, para que no se repitan a cada rato
  const aptos = [1, 2, 3, 4, 5].filter((lvl) => questions.filter((q) => q.level === lvl && q.basic).length >= MIN_BASICAS_NIVEL);
  return new Set(shuffled(aptos, mulberry32(seedFrom(`basicas:${day}`))).slice(0, MAX_BASIC));
}

/** Preguntas de la escalera del día, ya ordenadas por escalón. */
function escaleraProgramada(questions: readonly Question[], day: string): Question[] {
  const conBasica = nivelesConBasica(questions, day);
  const rand = mulberry32(seedFrom(`escalera:${day}`));
  const escalera: Question[] = [];
  for (const lvl of [1, 2, 3, 4, 5]) {
    const { lvbp, basica } = bloquesDelNivel(questions, lvl, day);
    const grupo = conBasica.has(lvl) && basica ? [...lvbp.slice(0, POR_NIVEL - 1), basica] : lvbp.slice(0, POR_NIVEL);
    if (grupo.length < POR_NIVEL) throw new Error(`Faltan preguntas de nivel ${lvl}`);
    escalera.push(...shuffled(grupo, rand));
  }
  return escalera;
}

/**
 * Reto del día: un bloque fijo del banco por nivel (calendario sin repetir) y las reservas del resto,
 * dejando para el final las que tocan en los próximos días.
 */
export function escaleraDelDia(questions: readonly Question[], day: string): Ladder {
  const ladder = escaleraProgramada(questions, day);
  const hoy = new Set(ladder.map((q) => q.id));
  const manana = new Set(escaleraProgramada(questions, siguienteDia(day)).map((q) => q.id));
  const rand = mulberry32(seedFrom(`reservas:${day}`));
  const bullpen = [1, 2, 3, 4, 5].map((lvl) => {
    const resto = shuffled(questions.filter((q) => q.level === lvl && !hoy.has(q.id)), rand);
    const lvbp = resto.filter((q) => !q.basic);
    const base = lvbp.length >= 3 ? lvbp : resto;
    return [...base.filter((q) => !manana.has(q.id)), ...base.filter((q) => manana.has(q.id))];
  });
  return { ladder, bullpen };
}

const siguienteDia = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);

/** Banco del juego libre: todo menos lo que toca en el reto de hoy y de los dos días siguientes. */
export function bancoLibre(questions: readonly Question[], day: string): Question[] {
  const reservadas = new Set<string>();
  let d = day;
  for (let k = 0; k < 3; k++) {
    escaleraProgramada(questions, d).forEach((q) => reservadas.add(q.id));
    d = siguienteDia(d);
  }
  return questions.filter((q) => !reservadas.has(q.id));
}

/** Partidas de juego libre permitidas por día (v1.5, Victor). */
export const LIBRES_POR_DIA = 3;

/** Semilla de la partida libre número `n` (0..2) del día: la misma para quien recargue o borre sus datos. */
export const libreSeed = (day: string, n: number) => `libre:${day}:${n}`;
