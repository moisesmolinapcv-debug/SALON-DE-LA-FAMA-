// Rango de la cinta de años del Almanaque: se calcula del banco para que nunca falte una respuesta correcta.

/** Mínimo = década anterior a la del suceso más antiguo; máximo = año actual; arranque = centro de la cinta. */
export function almanaqueRange(eventYears: readonly number[], currentYear: number) {
  const oldest = eventYears.length ? Math.min(...eventYears) : currentYear;
  const min = Math.floor(oldest / 10) * 10 - 10;
  const max = currentYear;
  return { min, max, start: Math.round((min + max) / 2) };
}

/** Segundos para responder cada suceso; si se acaban, ese suceso suma 0 carreras y se pasa al siguiente (Victor, 17/10/2026). */
export const ALMANAQUE_SEGUNDOS = 90;
