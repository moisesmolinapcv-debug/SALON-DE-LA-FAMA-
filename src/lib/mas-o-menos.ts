// Más o Menos (PLAN §3.2, modo 6): ¿quién tuvo más? Se juega hasta acumular 3 outs o agotar el lote del día.
import { bloqueDelDia } from "@/lib/calendario";
import { mulberry32, seedFrom, shuffled } from "@/lib/rng";

export type StatItem = {
  id: string; // id del hecho publicado
  player: string;
  stat: string; // clave de la estadística (hits, jonrones...)
  value: number;
  scope: string; // "carrera" o "temporada 2019-20"
  until?: string; // última temporada contada, en acumulados
};

/** Tope de duelos por partida para no quemar el banco (decisión de Victor: lote preestablecido por día). */
export const DAILY_DUELS = 5;
export const MAX_OUTS = 3;

export type Duel = { a: StatItem; b: StatItem; winner: "a" | "b" };

/** Dos datos son comparables si miden lo mismo en el mismo alcance. */
export const comparable = (a: StatItem, b: StatItem) =>
  a.stat === b.stat && a.scope === b.scope && a.player !== b.player && a.value !== b.value;

/** Cadena de duelos con la misma semilla para todos (reto diario). Evita repetir jugador seguido. */
export function buildDuels(items: readonly StatItem[], seed: string, count = DAILY_DUELS): Duel[] {
  const rand = mulberry32(seedFrom(seed));
  const pool = shuffled(items, rand);
  const duels: Duel[] = [];
  const usedPairs = new Set<string>();
  for (const a of pool) {
    for (const b of pool) {
      if (!comparable(a, b)) continue;
      const key = [a.id, b.id].sort().join("|");
      if (usedPairs.has(key)) continue;
      usedPairs.add(key);
      duels.push({ a, b, winner: a.value > b.value ? "a" : "b" });
      break;
    }
    if (duels.length >= count) break;
  }
  return duels;
}

/** Todos los duelos posibles (cada pareja comparable una sola vez), en orden estable. */
export function todosLosDuelos(items: readonly StatItem[]): (Duel & { id: string })[] {
  const duelos: (Duel & { id: string })[] = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (!comparable(items[i], items[j])) continue;
      const id = [items[i].id, items[j].id].sort().join("|");
      // El lado en que cae cada pelotero sale de la pareja, no del día, para que el duelo sea siempre igual
      const [a, b] = seedFrom(id) % 2 === 0 ? [items[i], items[j]] : [items[j], items[i]];
      duelos.push({ id, a, b, winner: a.value > b.value ? "a" : "b" });
    }
  }
  return duelos;
}

/** Los duelos que tocan en `day`: no se repite ninguno hasta agotar todas las parejas. */
export function duelosDelDia(items: readonly StatItem[], day: string, count = DAILY_DUELS): Duel[] {
  return bloqueDelDia(todosLosDuelos(items), count, day, "mas-o-menos");
}

export const hitsLabel = (n: number) => `${n} ${n === 1 ? "acierto" : "aciertos"}`;
