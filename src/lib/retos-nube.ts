// Los retos del día se guardan también en la cuenta: así otro dispositivo sabe que ya jugaste y muestra la misma carta final.
// Esta parte no toca la red ni el almacenamiento: solo decide qué debe quedar guardado en el dispositivo.

export type FilaNube = { modo: string; carreras: number; segundos: number | null; creado_en: string; detalle?: unknown };

/** Lo que se guarda en el dispositivo por cada reto del día jugado. */
export type ResultadoGuardado = { runs: number; at?: number; segundos?: number; desdeNube?: boolean; sinDetalle?: boolean; [k: string]: unknown };

/** Tope del resumen que se manda a la nube (el servidor acepta hasta 4096 bytes). */
export const MAX_DETALLE = 3800;

const esObjeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Forma mínima que necesita la pantalla de resultado de cada modo; un resumen dañado nunca debe llegar a ella. */
export function detalleValido(modo: string, d: unknown): d is Record<string, unknown> {
  if (!esObjeto(d)) return false;
  if (modo === "millonario") return typeof d.ending === "string" && Array.isArray(d.marks) && Number.isFinite(Number(d.stepsCleared));
  return typeof d.title === "string" && typeof d.script === "string" && typeof d.grid === "string" && typeof d.summary === "string" && Array.isArray(d.stats);
}

/** Resumen listo para enviar a la nube, o null si no hay (resultado traído de la nube sin resumen) o si pesa demasiado. */
export function detalleParaNube(modo: string, local: unknown): Record<string, unknown> | null {
  if (!esObjeto(local) || local.sinDetalle || !detalleValido(modo, local)) return null;
  const { desdeNube: _a, sinDetalle: _b, ...limpio } = local;
  void _a;
  void _b;
  return JSON.stringify(limpio).length <= MAX_DETALLE ? limpio : null;
}

/**
 * Qué debe quedar guardado en este dispositivo para un resultado que la cuenta tiene en la nube.
 * La nube manda (es lo que cuenta para el ranking y el bono): si aquí falta o dice otra cosa, se reemplaza; si coincide,
 * solo se alinea la hora (el primer modo ganado se decide con la hora del servidor). Devuelve null si no hay nada que cambiar.
 */
export function resultadoDesdeNube(fila: FilaNube, local: ResultadoGuardado | null): ResultadoGuardado | null {
  const at = Date.parse(fila.creado_en);
  const hora = Number.isFinite(at) ? at : undefined;
  if (local && Number(local.runs) === fila.carreras) return hora === undefined || local.at === hora ? null : { ...local, at: hora };
  const base: Record<string, unknown> = detalleValido(fila.modo, fila.detalle) ? { ...fila.detalle } : { sinDetalle: true };
  const segundos = fila.segundos ?? (typeof base.segundos === "number" ? base.segundos : undefined);
  return { ...base, runs: fila.carreras, ...(segundos ? { segundos } : {}), ...(hora !== undefined ? { at: hora } : {}), desdeNube: true };
}

/** Tarjeta de último recurso para un resultado de la nube sin resumen: solo lo que sí se sabe (las carreras). */
export function tarjetaSimple(runs: number) {
  return {
    title: "Reto completado",
    script: "tu jugada de hoy",
    runs,
    stats: [] as { label: string; value: string }[],
    grid: "",
    summary: `${runs} ${runs === 1 ? "carrera" : "carreras"}`,
  };
}
