// Calendario fijo de retos: cada día toca un bloque distinto del banco y no se repite hasta agotarlo.
// El orden de cada vuelta sale de una semilla fija, así que es el mismo para todos los jugadores.
import { mulberry32, seedFrom, shuffled } from "@/lib/rng";

/** Día corrido desde 1970 de una clave AAAA-MM-DD. */
export const numeroDeDia = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86400000);

/** El día (AAAA-MM-DD) que va al final de una semilla como "rosco:2026-10-17". */
export const diaDeSemilla = (seed: string) => seed.slice(seed.lastIndexOf(":") + 1).slice(-10);

/** Días que dura una vuelta completa del banco con `porDia` elementos diarios. */
export const diasPorVuelta = (total: number, porDia: number) => Math.max(1, Math.floor(total / porDia));

/**
 * Elementos que tocan en `day`. El banco se ordena una sola vez (orden fijo, igual para todos) y se reparte
 * `porDia` por día en rueda: cada elemento vuelve exactamente cada `diasPorVuelta` días, así que nunca se repite
 * antes. Solo el orden dentro del día cambia con la fecha. Si el banco es menor que `porDia`, se devuelve completo.
 */
export function bloqueDelDia<T extends { id: string }>(banco: readonly T[], porDia: number, day: string, etiqueta: string): T[] {
  if (banco.length <= porDia) return banco.slice();
  const ordenado = banco.slice().sort((a, b) => a.id.localeCompare(b.id));
  const largo = diasPorVuelta(ordenado.length, porDia);
  const pos = ((numeroDeDia(day) % largo) + largo) % largo;
  const fijo = shuffled(ordenado, mulberry32(seedFrom(`${etiqueta}:orden`)));
  return shuffled(fijo.slice(pos * porDia, (pos + 1) * porDia), mulberry32(seedFrom(`${etiqueta}:${day}`)));
}
