// Comparación de respuestas escritas: tolera tildes, mayúsculas, puntuación y espacios (PLAN §3.2, modo 4)

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** ¿La respuesta coincide con la correcta o con alguna variante aceptada? */
export function matchesAnswer(input: string, answer: string, accepted: readonly string[] = []): boolean {
  const n = normalize(input);
  if (!n) return false;
  return [answer, ...accepted].some((a) => normalize(a) === n);
}

const ARTICULOS = /^(el|la|los|las|un|una) /;

function compacto(text: string): string {
  return normalize(text).replace(ARTICULOS, "").replace(/ /g, "");
}

/** Distancia de edición con transposiciones (Damerau, variante OSA). */
function distancia(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/**
 * Comparación tolerante (Rosco): ignora espacios, guiones y artículos iniciales ("doble play",
 * "doble-play", "doubleplay") y perdona un error de tecleo en palabras de 5 a 8 letras
 * (dos en las más largas). La primera letra debe coincidir.
 */
export function matchesLoose(input: string, answer: string, accepted: readonly string[] = []): boolean {
  if (matchesAnswer(input, answer, accepted)) return true;
  const n = compacto(input);
  if (!n) return false;
  return [answer, ...accepted].some((a) => {
    const c = compacto(a);
    if (n === c) return true;
    const max = c.length >= 9 ? 2 : c.length >= 5 ? 1 : 0;
    return max > 0 && n[0] === c[0] && distancia(n, c) <= max;
  });
}
