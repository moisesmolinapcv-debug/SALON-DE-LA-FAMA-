// Retos por enlace (F4a): "te reto a superar mis N carreras". El enlace lleva modo, día y carreras;
// no revela respuestas ni cuenta para racha o ranking.
import { MODOS_DEL_DIA } from "@/lib/progreso";

export const CLAVE_RETO = "sdlf:reto";

export type Reto = { m: string; d: string; c: number };

export function crearEnlaceReto(origen: string, reto: Reto): string {
  return `${origen}/reto?m=${encodeURIComponent(reto.m)}&d=${reto.d}&c=${reto.c}`;
}

/** Lee y valida los parámetros del enlace; devuelve null si algo no cuadra. */
export function leerReto(params: URLSearchParams): Reto | null {
  const m = params.get("m") ?? "";
  const d = params.get("d") ?? "";
  const c = Number(params.get("c"));
  if (!(MODOS_DEL_DIA as readonly string[]).includes(m)) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(`${d}T00:00:00Z`))) return null;
  if (!Number.isInteger(c) || c < 0 || c > 1_000_000) return null;
  return { m, d, c };
}

export function leerRetoGuardado(texto: string | null): Reto | null {
  if (!texto) return null;
  try {
    const v = JSON.parse(texto);
    return leerReto(new URLSearchParams({ m: String(v.m), d: String(v.d), c: String(v.c) }));
  } catch {
    return null;
  }
}

/** Frase de resultado frente al reto de un amigo. */
export function veredictoReto(objetivo: number, carreras: number): string {
  if (carreras > objetivo) return `¡Superaste el reto! Hiciste ${carreras} carreras contra ${objetivo}.`;
  if (carreras === objetivo) return `Empate a ${objetivo} carreras. ¡Casi!`;
  return `Te faltaron ${objetivo - carreras} carreras para superar las ${objetivo} del reto.`;
}
