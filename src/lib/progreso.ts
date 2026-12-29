// Progreso del jugador guardado en este dispositivo (F4a): racha diaria, protectores y colección.
// Cuando exista la cuenta (F4b) se sincroniza con el servidor.
import { saveDaily } from "@/lib/daily-store";

export const CLAVE_PROGRESO = "sdlf:progreso";
export const MODOS_DEL_DIA = ["millonario", "almanaque", "quien-es", "rosco", "mas-o-menos"] as const;
export const MAX_PROTECTORES = 2;
const MAX_LIBRES = 3; // mismo valor que LIBRES_POR_DIA (src/lib/millonario.ts)

export type Progreso = {
  racha: number; // días seguidos hasta `ultimo`
  mejor: number;
  ultimo: string | null; // último día con al menos un reto terminado (AAAA-MM-DD)
  protectores: number;
  hoy: { dia: string; modos: string[]; premiado: boolean; sobre: boolean; libres: number }; // sobre del bono abierto y partidas libres de Millonario empezadas hoy
  placas: string[]; // ids de las fichas de ¿Quién es? reconocidas
};

export const progresoVacio = (): Progreso => ({ racha: 0, mejor: 0, ultimo: null, protectores: 0, hoy: { dia: "", modos: [], premiado: false, sobre: false, libres: 0 }, placas: [] });

/** Días de diferencia entre dos claves AAAA-MM-DD. */
export function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

export function leerProgreso(texto: string | null): Progreso {
  if (!texto) return progresoVacio();
  try {
    const v = JSON.parse(texto);
    const base = progresoVacio();
    return {
      racha: Number.isInteger(v.racha) ? v.racha : 0,
      mejor: Number.isInteger(v.mejor) ? v.mejor : 0,
      ultimo: typeof v.ultimo === "string" ? v.ultimo : null,
      protectores: Math.max(0, Math.min(MAX_PROTECTORES, Number.isInteger(v.protectores) ? v.protectores : 0)),
      hoy:
        v.hoy && typeof v.hoy.dia === "string" && Array.isArray(v.hoy.modos)
          ? { dia: v.hoy.dia, modos: v.hoy.modos.map(String), premiado: !!v.hoy.premiado, sobre: !!v.hoy.sobre, libres: Number.isInteger(v.hoy.libres) ? Math.max(0, Math.min(MAX_LIBRES, v.hoy.libres)) : 0 }
          : base.hoy,
      placas: Array.isArray(v.placas) ? v.placas.map(String) : [],
    };
  } catch {
    return progresoVacio();
  }
}

/** Anota un reto del día terminado: avanza la racha, gasta protectores si hubo días sin jugar y premia los 5 retos. */
export function conRetoCompletado(p: Progreso, modo: string, dia: string): Progreso {
  const hoy = p.hoy.dia === dia ? { ...p.hoy, modos: p.hoy.modos.slice() } : { dia, modos: [], premiado: false, sobre: false, libres: 0 };
  if (!hoy.modos.includes(modo)) hoy.modos.push(modo);
  let { racha, mejor, protectores } = p;
  if (p.ultimo !== dia) {
    const faltaron = p.ultimo === null ? 0 : diasEntre(p.ultimo, dia) - 1;
    if (p.ultimo === null || faltaron < 0) racha = 1;
    else if (faltaron === 0) racha += 1;
    else if (faltaron <= protectores) {
      protectores -= faltaron;
      racha += 1;
    } else racha = 1;
    mejor = Math.max(mejor, racha);
  }
  if (!hoy.premiado && MODOS_DEL_DIA.every((m) => hoy.modos.includes(m))) {
    hoy.premiado = true;
    protectores = Math.min(MAX_PROTECTORES, protectores + 1);
  }
  return { ...p, racha, mejor, ultimo: dia, protectores, hoy };
}

/** Racha que se le muestra al jugador hoy: sigue viva si jugó ayer, hoy o si los protectores cubren los días perdidos. */
export function rachaVigente(p: Progreso, hoy: string): { dias: number; protegida: boolean; enPeligro: boolean } {
  if (p.ultimo === null || p.racha === 0) return { dias: 0, protegida: false, enPeligro: false };
  const sinJugar = diasEntre(p.ultimo, hoy); // 0 = hoy, 1 = ayer
  if (sinJugar <= 0) return { dias: p.racha, protegida: false, enPeligro: false };
  const faltaron = sinJugar - 1;
  if (faltaron === 0) return { dias: p.racha, protegida: false, enPeligro: true };
  if (faltaron <= p.protectores) return { dias: p.racha, protegida: true, enPeligro: true };
  return { dias: 0, protegida: false, enPeligro: false };
}

export function retosHoy(p: Progreso, dia: string): number {
  return p.hoy.dia === dia ? p.hoy.modos.length : 0;
}

/** Anota que el sobre del bono de ese día ya se abrió (en cualquier dispositivo de la cuenta). */
export function conSobreAbierto(p: Progreso, dia: string): Progreso {
  if (p.hoy.dia === dia && p.hoy.sobre) return p;
  const hoy = p.hoy.dia === dia ? p.hoy : { dia, modos: [], premiado: false, sobre: false, libres: 0 };
  return { ...p, hoy: { ...hoy, sobre: true } };
}

/** Anota cuántas partidas libres del Millonario se han empezado ese día (nunca baja). */
export function conLibres(p: Progreso, dia: string, n: number): Progreso {
  const libres = Math.max(0, Math.min(MAX_LIBRES, Math.trunc(n) || 0));
  if (p.hoy.dia === dia && p.hoy.libres >= libres) return p;
  if (p.hoy.dia !== dia && libres === 0) return p;
  const hoy = p.hoy.dia === dia ? p.hoy : { dia, modos: [], premiado: false, sobre: false, libres: 0 };
  return { ...p, hoy: { ...hoy, libres } };
}

export function conPlaca(p: Progreso, id: string): Progreso {
  return p.placas.includes(id) ? p : { ...p, placas: [...p.placas, id] };
}

function leerAlmacen(): Progreso {
  try {
    return leerProgreso(localStorage.getItem(CLAVE_PROGRESO));
  } catch {
    return progresoVacio();
  }
}

/** Efectos: guardan en el dispositivo y avisan a las pantallas abiertas. */
export function completarReto(modo: string, dia: string) {
  saveDaily(CLAVE_PROGRESO, conRetoCompletado(leerAlmacen(), modo, dia));
}

/** Partidas libres anotadas en la clave propia del Millonario libre (la que usaban las versiones anteriores). */
export function libresDeTexto(texto: string | null): number {
  try {
    const n = JSON.parse(texto ?? "null")?.n;
    return Number.isInteger(n) ? Math.max(0, Math.min(MAX_LIBRES, n)) : 0;
  } catch {
    return 0;
  }
}

/** Guarda en la cuenta (vía el progreso) que el sobre de hoy ya se abrió. */
export function marcarSobreAbierto(dia: string) {
  const p = leerAlmacen();
  const nuevo = conSobreAbierto(p, dia);
  if (nuevo !== p) saveDaily(CLAVE_PROGRESO, nuevo);
}

/** Guarda en la cuenta cuántas partidas libres se han empezado hoy. */
export function marcarLibres(dia: string, n: number) {
  const p = leerAlmacen();
  const nuevo = conLibres(p, dia, n);
  if (nuevo !== p) saveDaily(CLAVE_PROGRESO, nuevo);
}

/** Partidas libres empezadas ese día según el progreso (0 si el progreso es de otro día). */
export function libresDelDia(dia: string): number {
  const p = leerAlmacen();
  return p.hoy.dia === dia ? p.hoy.libres : 0;
}

export function desbloquearPlaca(id: string) {
  saveDaily(CLAVE_PROGRESO, conPlaca(leerAlmacen(), id));
}

/** Une el progreso del teléfono con el de la cuenta sin perder nada: se queda con lo más avanzado de cada lado. */
export function fusionarProgreso(local: Progreso, remoto: Progreso): Progreso {
  const masReciente = (local.ultimo ?? "") >= (remoto.ultimo ?? "") ? local : remoto;
  const hoy = local.hoy.dia >= remoto.hoy.dia ? local.hoy : remoto.hoy;
  return {
    racha: masReciente.racha,
    mejor: Math.max(local.mejor, remoto.mejor),
    ultimo: masReciente.ultimo,
    protectores: masReciente.protectores,
    hoy:
      local.hoy.dia === remoto.hoy.dia
        ? {
            dia: hoy.dia,
            modos: [...new Set([...local.hoy.modos, ...remoto.hoy.modos])],
            premiado: local.hoy.premiado || remoto.hoy.premiado,
            sobre: local.hoy.sobre || remoto.hoy.sobre,
            libres: Math.max(local.hoy.libres, remoto.hoy.libres),
          }
        : hoy,
    placas: [...new Set([...local.placas, ...remoto.placas])],
  };
}
