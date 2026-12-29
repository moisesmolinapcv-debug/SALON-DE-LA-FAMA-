// Los datos de juego viven en el teléfono (racha, resultados del día, sobre abierto...). Como el teléfono lo pueden usar
// varias cuentas, cada cuenta guarda los suyos aparte y se intercambian al cambiar de usuario, para que no se mezclen.

const DUENIO = "sdlf:duenio";
const PREFIJO_COPIA = "sdlf:u:";
/** Claves de "sdlf:" que son del teléfono y no de la cuenta: ajustes, cola de reportes, tabla de posiciones y marcadores (son públicos) y copias de perfil. */
const DEL_TELEFONO = ["sdlf:reportes", "sdlf:muted", "sdlf:movimiento", "sdlf:demo-carta", "sdlf:descarga-cerrada", "sdlf:posiciones", "sdlf:marcadores", DUENIO];
const esDeLaCuenta = (k: string) => k.startsWith("sdlf:") && !k.startsWith(PREFIJO_COPIA) && !k.startsWith("sdlf:perfil:") && !DEL_TELEFONO.includes(k);

/**
 * Deja en el teléfono los datos de la cuenta `id`. Si antes los usaba otra cuenta, los de esa se guardan aparte
 * (y vuelven si ella regresa); si no había dueño, los datos existentes pasan a esta cuenta. Devuelve true si cambió algo.
 */
export function entregarDatosA(id: string, almacen: Storage = localStorage): boolean {
  try {
    const dueno = almacen.getItem(DUENIO);
    if (dueno === id) return false;
    if (dueno) {
      const claves = Object.keys(almacen).filter(esDeLaCuenta);
      const guardar: Record<string, string> = {};
      for (const k of claves) guardar[k] = almacen.getItem(k) ?? "";
      // Primero se asegura la copia de la cuenta anterior; solo después se borran sus claves
      almacen.setItem(PREFIJO_COPIA + dueno, JSON.stringify(guardar));
      claves.forEach((k) => almacen.removeItem(k));
      const propios = almacen.getItem(PREFIJO_COPIA + id);
      if (propios) {
        try {
          for (const [k, v] of Object.entries(JSON.parse(propios) as Record<string, string>)) if (esDeLaCuenta(k)) almacen.setItem(k, v);
        } catch {
          // copia dañada: esta cuenta empieza limpia y se recupera desde la nube
        }
        almacen.removeItem(PREFIJO_COPIA + id);
      }
    }
    almacen.setItem(DUENIO, id);
    return Boolean(dueno);
  } catch {
    return false;
  }
}
