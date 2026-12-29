// Reglas de puntuación en carreras (PLAN DE TRABAJO §3)

/** El Almanaque: carreras según la distancia en años (PLAN v1.8): exacto 3, a 1 año 2, a 2-3 años 1. */
export function almanaqueRuns(guessYear: number, realYear: number): number {
  const d = Math.abs(guessYear - realYear);
  if (d === 0) return 3;
  if (d === 1) return 2;
  if (d <= 3) return 1;
  return 0;
}

/** ¿Quién es el pelotero?: 6 carreras con 1 pista, 1 carrera con 6 pistas (§3.2, modo 3). */
export function quienEsRuns(cluesUsed: number): number {
  if (cluesUsed < 1 || cluesUsed > 6) return 0;
  return 7 - cluesUsed;
}

/** El Millonario (PLAN v1.8): una carrera por respuesta correcta. Los escalones 5 y 10 son seguros. */
export const MILLONARIO_LADDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
export const MILLONARIO_SAFE_STEPS = [5, 10];
export const MAX_OUTS = 3;

/** Carreras aseguradas al haber superado `stepsCleared` escalones. */
export function millonarioSafeRuns(stepsCleared: number): number {
  const safe = MILLONARIO_SAFE_STEPS.filter((s) => s <= stepsCleared).pop();
  return safe ? MILLONARIO_LADDER[safe - 1] : 0;
}
