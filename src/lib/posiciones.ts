// Tabla de posiciones de la LVBP: viene de la API de estadísticas de MLB (liga 135) y se actualiza cada vez que termina un juego.
// Si la API tarda en reflejar un juego ya terminado, la tabla se calcula con los resultados del calendario hasta que se ponga al día.

export const LIGA_LVBP = 135;

/** Temporada de la API: arranca en el año de octubre y dura hasta enero del siguiente. */
export function temporadaDe(ahora: number): number {
  const f = new Date(ahora);
  return f.getUTCMonth() >= 6 ? f.getUTCFullYear() : f.getUTCFullYear() - 1;
}

export type FilaPosicion = {
  id: number;
  equipo: string;
  jj: number;
  jg: number;
  jp: number;
  /** Porcentaje de victorias, por ejemplo ".833". */
  pct: string;
  /** Juegos de diferencia con el líder: "-" para el líder. */
  dif: string;
  /** Racha: "G4" (ganados) o "P2" (perdidos). Vacía si no hay. */
  racha: string;
};

export type Posiciones = { filas: FilaPosicion[]; actualizado: string; titulo?: string };

/** Nombres cortos por equipo (la API los trae sin tildes). */
export const NOMBRES: Record<number, string> = {
  692: "Águilas",
  693: "Cardenales",
  694: "Caribes",
  695: "Leones",
  696: "Navegantes",
  697: "Bravos",
  698: "Tiburones",
  699: "Tigres",
};

const entero = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);
const texto = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);

/** "W4" → "G4", "L2" → "P2". */
function rachaEnEspanol(codigo: unknown): string {
  const m = typeof codigo === "string" ? /^([WL])(\d{1,2})$/.exec(codigo) : null;
  return m ? `${m[1] === "W" ? "G" : "P"}${m[2]}` : "";
}

/** Convierte la respuesta de la API de MLB. Devuelve null si no tiene la forma esperada. */
export function leerPosiciones(json: unknown): Posiciones | null {
  const registros = (json as { records?: unknown })?.records;
  if (!Array.isArray(registros)) return null;
  const reg = registros.find((r) => r?.standingsType === "regularSeason") ?? registros[0];
  const equipos: unknown = reg?.teamRecords;
  if (!Array.isArray(equipos)) return null;
  const filas: FilaPosicion[] = [];
  for (const e of equipos) {
    const id = entero(e?.team?.id);
    const jg = entero(e?.wins);
    const jp = entero(e?.losses);
    const jj = entero(e?.gamesPlayed);
    const pct = texto(e?.winningPercentage, 6);
    const dif = texto(e?.leagueGamesBack ?? e?.gamesBack, 6);
    const nombre = (id !== null && NOMBRES[id]) || texto(e?.team?.name, 40);
    if (id === null || jg === null || jp === null || jj === null || !pct || !dif || !nombre) return null;
    filas.push({ id, equipo: nombre, jj, jg, jp, pct, dif, racha: rachaEnEspanol(e?.streak?.streakCode) });
  }
  if (filas.length < 2) return null;
  const actualizado = texto(reg?.lastUpdated, 40) ?? "";
  return { filas, actualizado };
}

/** Revisa una tabla ya convertida (la que manda nuestro servidor o la guardada en el teléfono). Null si algo no cuadra. */
export function validarPosiciones(v: unknown): Posiciones | null {
  const o = v as { filas?: unknown; actualizado?: unknown; titulo?: unknown } | null;
  const filas = o?.filas;
  if (!Array.isArray(filas) || filas.length < 2 || filas.length > 12) return null;
  const limpias: FilaPosicion[] = [];
  for (const f of filas) {
    const id = entero(f?.id);
    const jj = entero(f?.jj);
    const jg = entero(f?.jg);
    const jp = entero(f?.jp);
    const equipo = texto(f?.equipo, 40);
    const pct = texto(f?.pct, 6);
    const dif = texto(f?.dif, 6);
    const racha = texto(f?.racha, 4);
    if (id === null || jj === null || jg === null || jp === null || !equipo || !pct || !dif || racha === null) return null;
    limpias.push({ id, equipo, jj, jg, jp, pct, dif, racha });
  }
  const titulo = texto(o?.titulo, 60);
  return {
    filas: limpias,
    actualizado: texto(o?.actualizado, 40) ?? "",
    ...(titulo ? { titulo } : {}),
  };
}

/** Juego terminado de la temporada o fase indicada, con su ganador. */
export type Resultado = { pk: number; inicio: string; ganador: number; perdedor: number };

/** Juegos terminados del `gameType` indicado ("R" regular, "D" comodín, "L" round robin, "W" gran final). */
export function leerResultadosPorTipo(json: unknown, gameType: string): Resultado[] | null {
  const fechas = (json as { dates?: unknown } | null)?.dates;
  if (!Array.isArray(fechas)) return null;
  const vistos = new Set<number>();
  const res: Resultado[] = [];
  for (const d of fechas) {
    const juegos = (d as { games?: unknown } | null)?.games;
    if (!Array.isArray(juegos)) continue;
    for (const g of juegos) {
      const pk = entero(g?.gamePk);
      const st = g?.status;
      if (pk === null || vistos.has(pk) || g?.gameType !== gameType || st?.abstractGameState !== "Final" || ["D", "C", "T", "U"].includes(st?.codedGameState)) continue;
      const v = entero(g?.teams?.away?.team?.id);
      const l = entero(g?.teams?.home?.team?.id);
      const vGana = g?.teams?.away?.isWinner === true;
      const lGana = g?.teams?.home?.isWinner === true;
      if (v === null || l === null || vGana === lGana) continue;
      vistos.add(pk);
      res.push({ pk, inicio: texto(g?.gameDate, 40) ?? "", ganador: vGana ? v : l, perdedor: vGana ? l : v });
    }
  }
  return res;
}

/** IDs de los equipos LVBP conocidos que aparecen (programados, en vivo o terminados) en una fase `gameType`. */
export function equiposPorTipo(json: unknown, gameType: string): number[] {
  const fechas = (json as { dates?: unknown } | null)?.dates;
  if (!Array.isArray(fechas)) return [];
  const ids = new Set<number>();
  for (const d of fechas) {
    const juegos = (d as { games?: unknown } | null)?.games;
    if (!Array.isArray(juegos)) continue;
    for (const g of juegos) {
      if (g?.gameType !== gameType) continue;
      if (g?.status?.codedGameState === "C" || /cancel/i.test(String(g?.status?.detailedState ?? ""))) continue;
      const v = entero(g?.teams?.away?.team?.id);
      const l = entero(g?.teams?.home?.team?.id);
      if (v !== null && v in NOMBRES) ids.add(v);
      if (l !== null && l in NOMBRES) ids.add(l);
    }
  }
  return [...ids];
}

/** Juegos terminados de la temporada regular en el calendario de la temporada. Null si la respuesta no tiene la forma esperada. */
export function leerResultados(json: unknown): Resultado[] | null {
  return leerResultadosPorTipo(json, "R");
}

/** ".833", "1.000", ".000". */
const promedio = (jg: number, jj: number) => (jj ? (jg / jj).toFixed(3).replace(/^0/, "") : ".000");

/** Tabla calculada con los resultados del calendario: misma forma que la de la API. */
export function tablaDesdeResultados(resultados: Resultado[], ids: number[] = Object.keys(NOMBRES).map(Number)): Posiciones | null {
  const orden = [...resultados].sort((a, b) => a.inicio.localeCompare(b.inicio) || a.pk - b.pk);
  const eq = new Map(ids.map((id) => [id, { jg: 0, jp: 0, racha: "" as string }]));
  for (const r of orden) {
    for (const [id, gano] of [[r.ganador, true], [r.perdedor, false]] as const) {
      const e = eq.get(id) ?? { jg: 0, jp: 0, racha: "" };
      if (gano) e.jg++;
      else e.jp++;
      const letra = gano ? "G" : "P";
      e.racha = e.racha.startsWith(letra) ? `${letra}${Number(e.racha.slice(1)) + 1}` : `${letra}1`;
      eq.set(id, e);
    }
  }
  if (eq.size < 2) return null;
  const filas = [...eq]
    .map(([id, e]) => ({ id, ...e, jj: e.jg + e.jp }))
    .sort((a, b) => b.jg / (b.jj || 1) - a.jg / (a.jj || 1) || b.jg - a.jg || a.jp - b.jp || (NOMBRES[a.id] ?? "").localeCompare(NOMBRES[b.id] ?? "", "es"));
  const lider = filas[0];
  return {
    filas: filas.map((f) => {
      const dif = (lider.jg - f.jg + (f.jp - lider.jp)) / 2;
      return { id: f.id, equipo: NOMBRES[f.id] ?? String(f.id), jj: f.jj, jg: f.jg, jp: f.jp, pct: promedio(f.jg, f.jj), dif: dif <= 0 ? "-" : dif.toFixed(1), racha: f.racha };
    }),
    actualizado: orden.at(-1)?.inicio ?? "",
  };
}

/**
 * La tabla que se muestra. La de la API es la oficial, pero tarda en reflejar los juegos que acaban de terminar
 * (el 20/10/2026 seguía sin el juego del 19 más de 12 horas después). Si algún equipo tiene en la API menos juegos
 * de los que el calendario ya da por terminados, se usa la tabla calculada con los resultados hasta que la API se ponga al día.
 */
export function elegirTabla(api: Posiciones | null, resultados: Resultado[] | null): { tabla: Posiciones; calculada: boolean } | null {
  if (!resultados) return api ? { tabla: api, calculada: false } : null;
  const calculada = tablaDesdeResultados(resultados);
  if (!api) return calculada && resultados.length ? { tabla: calculada, calculada: true } : null;
  if (!calculada) return { tabla: api, calculada: false };
  const jjApi = new Map(api.filas.map((f) => [f.id, f.jj]));
  const atrasada = calculada.filas.some((f) => (jjApi.get(f.id) ?? 0) < f.jj);
  return atrasada ? { tabla: calculada, calculada: true } : { tabla: api, calculada: false };
}

const FASES_POSTEMPORADA: readonly { tipo: "W" | "L" | "D"; titulo: string }[] = [
  { tipo: "W", titulo: "LVBP · Gran Final" },
  { tipo: "L", titulo: "LVBP · Round Robin" },
  { tipo: "D", titulo: "LVBP · Serie del Comodín" },
];

/**
 * Selecciona la tabla oficial más reciente de la temporada LVBP:
 * Gran Final ("W") → Round Robin ("L") → Serie del Comodín ("D") → Temporada regular ("R").
 */
export function elegirTablaTemporada(apiRegular: Posiciones | null, calendarioJson: unknown): { tabla: Posiciones; calculada: boolean } | null {
  if (calendarioJson && typeof calendarioJson === "object") {
    for (const fase of FASES_POSTEMPORADA) {
      const equipos = equiposPorTipo(calendarioJson, fase.tipo);
      if (equipos.length < 2) continue;
      const resultadosFase = leerResultadosPorTipo(calendarioJson, fase.tipo) ?? [];
      const tabla = tablaDesdeResultados(resultadosFase, equipos);
      if (tabla) return { tabla: { ...tabla, titulo: fase.titulo }, calculada: true };
    }
  }
  const resultadosReg = calendarioJson ? leerResultadosPorTipo(calendarioJson, "R") : null;
  const elegida = elegirTabla(apiRegular, resultadosReg);
  if (!elegida) return null;
  return { ...elegida, tabla: { ...elegida.tabla, titulo: "LVBP · Temporada regular" } };
}
