// Reinicio automático del almacenamiento local al cambiar de edición (Temporada Regular → Round Robin).
// Conserva la sesión de Supabase (sb-*), la caché del perfil (sdlf:perfil:*) y los ajustes del teléfono.

export const EDICION_ACTUAL = "round-robin-2026-27";
export const CLAVE_EDICION = "sdlf:edicion";

/** Claves "sdlf:" que pertenecen al dispositivo/configuración y NO se borran al cambiar de edición. */
const CONSERVAR_EXACTAS = new Set([
  CLAVE_EDICION,
  "sdlf:duenio",
  "sdlf:muted",
  "sdlf:movimiento",
  "sdlf:descarga-cerrada",
  "sdlf:reportes",
  "sdlf:marcadores",
]);

function debeBorrarse(clave: string): boolean {
  if (!clave.startsWith("sdlf:")) return false;
  if (CONSERVAR_EXACTAS.has(clave)) return false;
  if (clave.startsWith("sdlf:perfil:")) return false;
  return true;
}

/**
 * Si el teléfono todavía tiene datos de una edición anterior, limpia el progreso, partidas, sobres
 * y copias locales por cuenta (`sdlf:u:*`) sin cerrar la sesión ni borrar el alias/equipo.
 * Devuelve true si realizó limpieza.
 */
export function asegurarEdicionActual(almacen?: Storage): boolean {
  const store = almacen ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!store) return false;
  try {
    if (store.getItem(CLAVE_EDICION) === EDICION_ACTUAL) return false;
    const aBorrar: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k && debeBorrarse(k)) aBorrar.push(k);
    }
    for (const k of aBorrar) store.removeItem(k);
    store.setItem(CLAVE_EDICION, EDICION_ACTUAL);
    return true;
  } catch {
    return false;
  }
}
