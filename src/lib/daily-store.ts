// Resultado del reto del día guardado en este dispositivo (sin cuenta, PLAN DE TRABAJO §2)
import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  // Otra pestaña del mismo teléfono cambió lo guardado (por ejemplo, jugó el reto de hoy)
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Objeto guardado como texto JSON, o null si falta, está dañado o no es un objeto: un dato roto nunca debe tumbar una pantalla. */
export function leerJson<T extends object>(texto: string | null): T | null {
  if (!texto) return null;
  try {
    const v: unknown = JSON.parse(texto);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as T) : null;
  } catch {
    return null;
  }
}

/** Avisa a las pantallas que lo guardado cambió por fuera (por ejemplo, al cambiar de cuenta). */
export const avisarCambios = () => listeners.forEach((l) => l());

export function saveDaily(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // almacenamiento bloqueado: el juego sigue funcionando sin guardar
  }
  listeners.forEach((l) => l());
}

/** Texto guardado para la clave, o null. En el servidor siempre es null. */
export function useStored(key: string | null): string | null {
  return useSyncExternalStore(subscribe, () => (key ? read(key) : null), () => null);
}

const noop = () => () => {};
/** true solo en el navegador, después de hidratar. */
export function useMounted(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}

/** Valores guardados de varias claves, unidos en un texto: cambia cuando cambia cualquiera. */
export function useStoredJoined(keys: readonly string[]): string {
  return useSyncExternalStore(subscribe, () => keys.map((k) => read(k) ?? "").join("\u0001"), () => "");
}
