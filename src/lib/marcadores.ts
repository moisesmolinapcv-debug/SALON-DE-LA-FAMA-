// Barra de partidos en vivo de la LVBP: calendario del día de la API de estadísticas de MLB (liga 135) con su línea de juego.

import { LIGA_LVBP } from "@/lib/posiciones";

export { LIGA_LVBP };

const HORA_MS = 60 * 60 * 1000;
const DIA_MS = 24 * HORA_MS;
/** Venezuela es UTC-4 todo el año. */
const VET_OFFSET_MS = 4 * HORA_MS;
/** Tope de seguridad: a las 6 a. m. se pasa al día nuevo aunque la API siga mostrando un juego de anoche sin terminar. */
const TOPE_ANOCHE_H = 6;
/** Días hacia adelante en que se busca la próxima jornada cuando hoy no hay juegos. */
export const DIAS_ADELANTE = 7;

/** Fecha "AAAA-MM-DD" en hora de Venezuela. */
export function fechaVet(ms: number): string {
  return new Date(ms - VET_OFFSET_MS).toISOString().slice(0, 10);
}

/** Hora de Venezuela (0 a 23). */
const horaVet = (ms: number) => new Date(ms - VET_OFFSET_MS).getUTCHours();

/** Próxima medianoche de Venezuela después de `ms`. */
function proximaMedianoche(ms: number): number {
  return Math.floor((ms - VET_OFFSET_MS) / DIA_MS) * DIA_MS + DIA_MS + VET_OFFSET_MS;
}

/** Dirección del calendario de MLB: desde ayer hasta una semana adelante, con la línea de juego y los equipos. */
export function urlCalendario(base: string, ahora: number): string {
  const desde = fechaVet(ahora - DIA_MS);
  const hasta = fechaVet(ahora + DIAS_ADELANTE * DIA_MS);
  return `${base}/api/v1/schedule?sportId=17&leagueId=${LIGA_LVBP}&startDate=${desde}&endDate=${hasta}&hydrate=linescore,team`;
}

export type EstadoJuego = "programado" | "vivo" | "final" | "pospuesto" | "suspendido" | "cancelado";

export type Lado = {
  id: number;
  /** Abreviatura de la API: CAR, MAG, LAR, ZUL, ORI, ARA, LAG, MAR. */
  abrev: string;
  carreras: number | null;
  hits: number | null;
  errores: number | null;
  ganador: boolean;
};

export type Entrada = { v: number | null; l: number | null };

export type Juego = {
  pk: number;
  /** Día oficial del juego (hora de Venezuela), "AAAA-MM-DD". */
  fecha: string;
  /** Hora de inicio en ISO (UTC). */
  inicio: string;
  estado: EstadoJuego;
  /** Razón en español cuando la hay: "lluvia", "demorado". */
  motivo: string;
  visitante: Lado;
  local: Lado;
  /** Inning actual o último jugado; null si no ha empezado. */
  inning: number | null;
  alta: boolean;
  outs: number;
  bolas: number;
  strikes: number;
  /** Primera, segunda y tercera ocupadas. */
  bases: [boolean, boolean, boolean];
  bateador: string;
  lanzador: string;
  entradas: Entrada[];
  /** Innings programados (9, o 7 en algunos dobles). */
  programadas: number;
  /** Nueva fecha de un juego pospuesto, "AAAA-MM-DD" o "". */
  nuevaFecha: string;
};

export type Jornada = {
  /** "hoy", "anoche" (juegos de ayer que siguen en pantalla pasada la medianoche) o "proxima" (no hay juegos hoy). */
  tipo: "hoy" | "anoche" | "proxima";
  fecha: string;
  juegos: Juego[];
};

/** Abreviaturas propias por si la API no trae la suya. */
const ABREV: Record<number, string> = { 692: "ZUL", 693: "LAR", 694: "ORI", 695: "CAR", 696: "MAG", 697: "MAR", 698: "LAG", 699: "ARA" };

const entero = (v: unknown, max = 999) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null);
const texto = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);
const esFecha = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const esInstante = (v: unknown): v is string => typeof v === "string" && v.length <= 40 && !Number.isNaN(Date.parse(v));

const TERMINADOS: readonly EstadoJuego[] = ["final", "pospuesto", "suspendido", "cancelado"];
/** El juego ya no se va a mover hoy: terminó, se pospuso, se suspendió o se canceló. */
export const terminado = (j: Pick<Juego, "estado">) => TERMINADOS.includes(j.estado);

const MOTIVOS: Record<string, string> = { rain: "lluvia", weather: "clima", "inclement weather": "clima", "wet grounds": "terreno mojado" };

function leerEstado(status: Record<string, unknown> | undefined): { estado: EstadoJuego; motivo: string } {
  const codigo = texto(status?.codedGameState, 4) ?? "";
  const abstracto = texto(status?.abstractGameState, 20) ?? "";
  const detalle = texto(status?.detailedState, 60) ?? "";
  const razon = texto(status?.reason, 60) ?? "";
  const motivo = MOTIVOS[razon.toLowerCase()] ?? "";
  if (codigo === "D" || /postpon/i.test(detalle)) return { estado: "pospuesto", motivo };
  if (codigo === "C" || /cancel/i.test(detalle)) return { estado: "cancelado", motivo };
  if (codigo === "T" || codigo === "U" || /suspend/i.test(detalle)) return { estado: "suspendido", motivo };
  if (abstracto === "Final") return { estado: "final", motivo };
  if (abstracto === "Live") return { estado: "vivo", motivo: /delay/i.test(detalle) ? "demorado" : motivo };
  return { estado: "programado", motivo: /delay/i.test(detalle) ? "demorado" : "" };
}

function leerLado(equipo: Record<string, unknown> | undefined, linea: Record<string, unknown> | undefined): Lado | null {
  const team = equipo?.team as Record<string, unknown> | undefined;
  const id = entero(team?.id, 99999);
  if (id === null) return null;
  const abrev = (id in ABREV ? ABREV[id] : null) ?? texto(team?.abbreviation, 4);
  if (!abrev) return null;
  return {
    id,
    abrev,
    carreras: entero(equipo?.score) ?? entero(linea?.runs),
    hits: entero(linea?.hits),
    errores: entero(linea?.errors),
    ganador: equipo?.isWinner === true,
  };
}

const nombre = (p: unknown) => texto((p as { fullName?: unknown } | undefined)?.fullName, 60) ?? "";

/** Convierte un juego de la API. Null si le falta lo básico. */
export function leerJuego(g: unknown): Juego | null {
  const j = g as Record<string, unknown> | null;
  const pk = entero(j?.gamePk, 99_999_999);
  const fecha = j?.officialDate;
  const inicio = j?.gameDate;
  if (pk === null || !esFecha(fecha) || !esInstante(inicio)) return null;
  // Solo se dejan fuera los juegos de exhibición
  if (j?.gameType === "E" || j?.gameType === "S") return null;
  const teams = j?.teams as Record<string, Record<string, unknown>> | undefined;
  const ls = (j?.linescore ?? {}) as Record<string, unknown>;
  const lsTeams = ls.teams as Record<string, Record<string, unknown>> | undefined;
  const visitante = leerLado(teams?.away, lsTeams?.away);
  const local = leerLado(teams?.home, lsTeams?.home);
  if (!visitante || !local) return null;
  const { estado, motivo } = leerEstado(j?.status as Record<string, unknown> | undefined);
  const ofensiva = (ls.offense ?? {}) as Record<string, unknown>;
  const defensa = (ls.defense ?? {}) as Record<string, unknown>;
  const entradas: Entrada[] = Array.isArray(ls.innings)
    ? ls.innings.slice(0, 30).map((e: Record<string, Record<string, unknown>> | null) => ({ v: entero(e?.away?.runs), l: entero(e?.home?.runs) }))
    : [];
  const enJuego = estado === "vivo";
  return {
    pk,
    fecha,
    inicio,
    estado,
    motivo,
    visitante,
    local,
    inning: entero(ls.currentInning, 30),
    alta: ls.isTopInning !== false,
    outs: enJuego ? Math.min(entero(ls.outs, 3) ?? 0, 3) : 0,
    bolas: enJuego ? Math.min(entero(ls.balls, 4) ?? 0, 3) : 0,
    strikes: enJuego ? Math.min(entero(ls.strikes, 3) ?? 0, 2) : 0,
    bases: enJuego ? [Boolean(ofensiva.first), Boolean(ofensiva.second), Boolean(ofensiva.third)] : [false, false, false],
    bateador: enJuego ? nombre(ofensiva.batter) : "",
    lanzador: enJuego ? nombre(defensa.pitcher) : "",
    entradas,
    programadas: entero(ls.scheduledInnings, 30) ?? entero(j?.scheduledInnings, 30) ?? 9,
    nuevaFecha: esFecha(j?.rescheduleDate) ? j.rescheduleDate : esFecha(j?.rescheduleGameDate) ? j.rescheduleGameDate : "",
  };
}

/** Todos los juegos de la respuesta del calendario. Null si la respuesta no tiene la forma esperada. */
export function leerCalendario(json: unknown): Juego[] | null {
  const fechas = (json as { dates?: unknown } | null)?.dates;
  if (!Array.isArray(fechas)) return null;
  const juegos: Juego[] = [];
  for (const d of fechas) {
    const lista = (d as { games?: unknown } | null)?.games;
    if (!Array.isArray(lista)) continue;
    for (const g of lista) {
      const juego = leerJuego(g);
      if (juego) juegos.push(juego);
    }
  }
  return juegos;
}

const PESO: Record<EstadoJuego, number> = { vivo: 0, programado: 1, final: 2, suspendido: 2, pospuesto: 3, cancelado: 3 };

/** En vivo primero, luego los programados por hora y al final los terminados. */
export function ordenar(juegos: Juego[]): Juego[] {
  return [...juegos].sort((a, b) => PESO[a.estado] - PESO[b.estado] || a.inicio.localeCompare(b.inicio) || a.pk - b.pk);
}

/**
 * Qué juegos muestra la barra (regla de Victor, 20/10/2026):
 * - Los del día en curso, en hora de Venezuela, aunque ya hayan terminado.
 * - Pasada la medianoche, si un juego de ayer sigue en disputa, se espera a que termine antes de pasar al día nuevo.
 *   Tope de seguridad: a las 6 a. m. se pasa igual, por si la API deja un juego colgado.
 * - Si hoy no hay juegos, la próxima jornada con juegos de la semana. Si no hay ninguna, nada.
 */
export function elegirJornada(juegos: Juego[], ahora: number): Jornada | null {
  const hoy = fechaVet(ahora);
  const ayer = fechaVet(ahora - DIA_MS);
  const de = (f: string) => juegos.filter((j) => j.fecha === f);
  const deAyer = de(ayer);
  if (horaVet(ahora) < TOPE_ANOCHE_H && deAyer.some((j) => !terminado(j))) return { tipo: "anoche", fecha: ayer, juegos: ordenar(deAyer) };
  const deHoy = de(hoy);
  if (deHoy.length) return { tipo: "hoy", fecha: hoy, juegos: ordenar(deHoy) };
  const proxima = juegos.map((j) => j.fecha).filter((f) => f > hoy).sort()[0];
  return proxima ? { tipo: "proxima", fecha: proxima, juegos: ordenar(de(proxima)) } : null;
}

/**
 * Segundos que la respuesta puede guardarse en caché: 30 con juegos en vivo o a menos de 15 minutos de empezar;
 * si no, hasta 10 minutos, sin pasar del momento en que algo cambia (15 minutos antes del próximo juego o la medianoche).
 */
export function segundosDeCache(jornada: Jornada | null, ahora: number): number {
  const VIVO = 30;
  const juegos = jornada?.juegos ?? [];
  if (juegos.some((j) => j.estado === "vivo")) return VIVO;
  let limite = Math.min(ahora + 600_000, proximaMedianoche(ahora) + 5_000);
  for (const j of juegos) {
    if (j.estado !== "programado") continue;
    const aviso = Date.parse(j.inicio) - 15 * 60_000;
    if (aviso <= ahora) return VIVO;
    limite = Math.min(limite, aviso);
  }
  return Math.max(VIVO, Math.floor((limite - ahora) / 1000));
}

/** Revisa la jornada que manda nuestro servidor o la guardada en el teléfono. Null si algo no cuadra. */
export function validarJornada(v: unknown): Jornada | null {
  const o = v as Partial<Jornada> | null;
  if (!o || (o.tipo !== "hoy" && o.tipo !== "anoche" && o.tipo !== "proxima") || !esFecha(o.fecha) || !Array.isArray(o.juegos)) return null;
  if (o.juegos.length > 12) return null;
  const juegos: Juego[] = [];
  for (const x of o.juegos as unknown[]) {
    const j = validarJuego(x);
    if (!j) return null;
    juegos.push(j);
  }
  return { tipo: o.tipo, fecha: o.fecha, juegos };
}

const ESTADOS: readonly EstadoJuego[] = ["programado", "vivo", "final", "pospuesto", "suspendido", "cancelado"];
/** null si viene null; undefined si viene algo que no es un número válido. */
const numONulo = (v: unknown) => (v === null ? null : (entero(v) ?? undefined));

function validarLado(v: unknown): Lado | null {
  const l = v as Record<string, unknown> | null;
  const id = entero(l?.id, 99999);
  const abrev = texto(l?.abrev, 4);
  if (id === null || !abrev) return null;
  const carreras = numONulo(l?.carreras);
  const hits = numONulo(l?.hits);
  const errores = numONulo(l?.errores);
  if (carreras === undefined || hits === undefined || errores === undefined) return null;
  return { id, abrev, carreras, hits, errores, ganador: l?.ganador === true };
}

function validarJuego(v: unknown): Juego | null {
  const j = v as Record<string, unknown> | null;
  const pk = entero(j?.pk, 99_999_999);
  const estado = j?.estado as EstadoJuego;
  const visitante = validarLado(j?.visitante);
  const local = validarLado(j?.local);
  const bases = j?.bases;
  if (pk === null || !esFecha(j?.fecha) || !esInstante(j?.inicio) || !ESTADOS.includes(estado) || !visitante || !local) return null;
  if (!Array.isArray(bases) || bases.length !== 3 || !Array.isArray(j?.entradas) || j.entradas.length > 30) return null;
  const entradas: Entrada[] = [];
  for (const e of j.entradas as Record<string, unknown>[]) {
    const ve = numONulo(e?.v);
    const le = numONulo(e?.l);
    if (ve === undefined || le === undefined) return null;
    entradas.push({ v: ve, l: le });
  }
  return {
    pk,
    fecha: j.fecha as string,
    inicio: j.inicio as string,
    estado,
    motivo: texto(j.motivo, 30) ?? "",
    visitante,
    local,
    inning: j.inning === null ? null : entero(j.inning, 30),
    alta: j.alta !== false,
    outs: Math.min(entero(j.outs, 3) ?? 0, 3),
    bolas: Math.min(entero(j.bolas, 3) ?? 0, 3),
    strikes: Math.min(entero(j.strikes, 2) ?? 0, 2),
    bases: [bases[0] === true, bases[1] === true, bases[2] === true],
    bateador: texto(j.bateador, 60) ?? "",
    lanzador: texto(j.lanzador, 60) ?? "",
    entradas,
    programadas: entero(j.programadas, 30) ?? 9,
    nuevaFecha: esFecha(j.nuevaFecha) ? j.nuevaFecha : "",
  };
}
