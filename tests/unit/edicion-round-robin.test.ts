import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import almanaque from "@/content/almanaque.json";
import masOMenos from "@/content/mas-o-menos.json";
import millonario from "@/content/millonario.json";
import quienEs from "@/content/quien-es.json";
import rosco from "@/content/rosco.json";
import { bloqueDelDia } from "@/lib/calendario";
import { CARTAS_BONO } from "@/lib/cartas-bono";
import { CLAVE_EDICION, EDICION_ACTUAL, asegurarEdicionActual } from "@/lib/edicion";
import { duelosDelDia, todosLosDuelos, type StatItem } from "@/lib/mas-o-menos";
import { MAX_BASIC, bancoLibre, buildLadder, escaleraDelDia, libreSeed, type Question } from "@/lib/millonario";
import { MODES } from "@/lib/modes";
import { elegirTablaTemporada } from "@/lib/posiciones";

const DIAS_8 = [
  "2027-01-02",
  "2027-01-03",
  "2027-01-04",
  "2027-01-05",
  "2027-01-06",
  "2027-01-07",
  "2027-01-08",
  "2027-01-09",
];

function crearStorageSimulado(inicial: Record<string, string> = {}): Storage {
  const map = new Map<string, string>(Object.entries(inicial));
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? (map.get(k) ?? null) : null;
    },
    key(i: number) {
      return [...map.keys()][i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
}

describe("Edición Round Robin · Durabilidad de 8 días en los 5 modos", () => {
  it("mantiene activas las 5 salas", () => {
    expect(MODES).toHaveLength(5);
    expect(MODES.every((m) => m.playable)).toBe(true);
  });

  it("El Millonario cubre 8 días sin repetir preguntas LVBP, respeta MAX_BASIC=4 y soporta juego libre", () => {
    expect(MAX_BASIC).toBe(4);
    const qs = millonario as Question[];
    const lvbpVistas = new Set<string>();
    for (const dia of DIAS_8) {
      const { ladder, bullpen } = escaleraDelDia(qs, dia);
      expect(ladder).toHaveLength(15);
      const basicas = ladder.filter((q) => q.basic);
      expect(basicas.length).toBeLessThanOrEqual(MAX_BASIC);
      for (const q of ladder) {
        if (!q.basic) {
          expect(lvbpVistas.has(q.id)).toBe(false);
          lvbpVistas.add(q.id);
        }
      }
      expect(bullpen.every((lista) => lista.length >= 1)).toBe(true);

      const poolLibre = bancoLibre(qs, dia);
      for (const n of [0, 1, 2]) {
        const libre = buildLadder(poolLibre, libreSeed(dia, n));
        expect(libre.ladder).toHaveLength(15);
      }
    }
  });

  it("El Almanaque cubre 8 días (40 sucesos sin repetición)", () => {
    const vistos = new Set<string>();
    for (const dia of DIAS_8) {
      const bloque = bloqueDelDia(almanaque, 5, dia, "almanaque");
      expect(bloque).toHaveLength(5);
      for (const item of bloque) {
        expect(vistos.has(item.id)).toBe(false);
        vistos.add(item.id);
      }
    }
    expect(vistos.size).toBe(40);
  });

  it("¿Quién es el pelotero? cubre 8 días (8 peloteros distintos)", () => {
    const vistos = new Set<string>();
    for (const dia of DIAS_8) {
      const [item] = bloqueDelDia(quienEs, 1, dia, "quien-es");
      expect(item).toBeDefined();
      expect(item.clues).toHaveLength(6);
      expect(vistos.has(item.id)).toBe(false);
      vistos.add(item.id);
    }
    expect(vistos.size).toBe(8);
  });

  it("Rosco del Diamante cubre 8 días (8 roscos distintos)", () => {
    const vistos = new Set<string>();
    for (const dia of DIAS_8) {
      const [item] = bloqueDelDia(rosco, 1, dia, "rosco");
      expect(item).toBeDefined();
      expect(item.letters.length).toBeGreaterThanOrEqual(23);
      expect(vistos.has(item.id)).toBe(false);
      vistos.add(item.id);
    }
    expect(vistos.size).toBe(8);
  });

  it("Más o Menos genera >= 40 duelos comparables y cubre 8 días sin repetir pareja", () => {
    const items = masOMenos as StatItem[];
    expect(todosLosDuelos(items).length).toBeGreaterThanOrEqual(40);
    const pares = new Set<string>();
    for (const dia of DIAS_8) {
      const duelos = duelosDelDia(items, dia);
      expect(duelos).toHaveLength(5);
      for (const d of duelos) {
        const key = [d.a.id, d.b.id].sort().join("|");
        expect(pares.has(key)).toBe(false);
        pares.add(key);
      }
    }
    expect(pares.size).toBe(40);
  });
});

describe("Edición Round Robin · Limpieza de localStorage", () => {
  it("limpia progreso y partidas viejas conservando sesión, perfil y preferencias del teléfono", () => {
    const store = crearStorageSimulado({
      "sdlf:progreso": JSON.stringify({ racha: 12, mejor: 15, placas: ["Q001"] }),
      "sdlf:u:user1": JSON.stringify({ "sdlf:progreso": "{}" }),
      "sdlf:millonario:2026-10-20": JSON.stringify({ runs: 10 }),
      "sdlf:sobre:2026-10-20": "1",
      "sdlf:enviado:rosco:2026-10-20": "2",
      "sdlf:perfil:user1": JSON.stringify({ alias: "Caraquista", equipo: "leones" }),
      "sdlf:muted": "1",
      "sb-wmpfrokfzoejqjtoybks-auth-token": "token-prueba",
    });

    expect(asegurarEdicionActual(store)).toBe(true);
    expect(store.getItem(CLAVE_EDICION)).toBe(EDICION_ACTUAL);
    expect(store.getItem("sdlf:progreso")).toBeNull();
    expect(store.getItem("sdlf:u:user1")).toBeNull();
    expect(store.getItem("sdlf:millonario:2026-10-20")).toBeNull();
    expect(store.getItem("sdlf:sobre:2026-10-20")).toBeNull();
    expect(store.getItem("sdlf:enviado:rosco:2026-10-20")).toBeNull();

    expect(store.getItem("sdlf:perfil:user1")).toContain("Caraquista");
    expect(store.getItem("sdlf:muted")).toBe("1");
    expect(store.getItem("sb-wmpfrokfzoejqjtoybks-auth-token")).toBe("token-prueba");

    // En la segunda ejecución no borra el progreso nuevo
    store.setItem("sdlf:progreso", JSON.stringify({ racha: 1 }));
    expect(asegurarEdicionActual(store)).toBe(false);
    expect(store.getItem("sdlf:progreso")).toContain("1");
  });
});

describe("Edición Round Robin · Tabla de posiciones de postemporada", () => {
  const juego = (
    pk: number,
    gameType: string,
    away: number,
    home: number,
    final: boolean,
    awayWinner = false,
  ) => ({
    gamePk: pk,
    gameDate: `2027-01-0${pk}T23:00:00Z`,
    gameType,
    status: { abstractGameState: final ? "Final" : "Preview", codedGameState: final ? "F" : "S" },
    teams: {
      away: { team: { id: away }, isWinner: final ? awayWinner : undefined },
      home: { team: { id: home }, isWinner: final ? !awayWinner : undefined },
    },
  });

  it("muestra Serie del Comodín cuando solo existe gameType D", () => {
    const cal = { dates: [{ games: [juego(1, "D", 696, 698, false)] }] };
    const r = elegirTablaTemporada(null, cal);
    expect(r?.tabla.titulo).toBe("LVBP · Serie del Comodín");
    expect(r?.tabla.filas).toHaveLength(2);
    expect(r?.tabla.filas.every((f) => f.jj === 0)).toBe(true);
  });

  it("muestra Round Robin y calcula posiciones cuando existe gameType L", () => {
    const cal = {
      dates: [
        {
          games: [
            juego(1, "D", 696, 698, true, true),
            juego(2, "L", 693, 695, true, true),
            juego(3, "L", 699, 692, false),
            juego(4, "L", 696, 693, false),
          ],
        },
      ],
    };
    const r = elegirTablaTemporada(null, cal);
    expect(r?.tabla.titulo).toBe("LVBP · Round Robin");
    expect(r?.tabla.filas).toHaveLength(5);
    expect(r?.tabla.filas[0].equipo).toBe("Cardenales");
    expect(r?.tabla.filas[0].jg).toBe(1);
    expect(r?.tabla.filas.find((f) => f.equipo === "Leones")?.jp).toBe(1);
  });

  it("prioriza Gran Final cuando existe gameType W", () => {
    const cal = {
      dates: [
        {
          games: [
            juego(1, "L", 693, 695, true, true),
            juego(2, "W", 693, 696, true, true),
            juego(3, "W", 696, 693, true, true),
          ],
        },
      ],
    };
    const r = elegirTablaTemporada(null, cal);
    expect(r?.tabla.titulo).toBe("LVBP · Gran Final");
    expect(r?.tabla.filas).toHaveLength(2);
    expect(r?.tabla.filas.every((f) => f.jj === 2)).toBe(true);
  });
});

describe("Cartas de bono · Edición Round Robin", () => {
  it("asigna códigos, porcentajes ascendentes y pesos decrecientes por nivel de carta", () => {
    expect(CARTAS_BONO).toHaveLength(5);
    expect(CARTAS_BONO.map((c) => c.etiqueta)).toEqual(["Bronce", "Plata", "Oro", "Platino", "Leyenda"]);
    expect(CARTAS_BONO.map((c) => c.codigo)).toEqual(["NOVATO", "PROMESA", "ESTRELLA", "MVP", "LEYENDA"]);
    expect(CARTAS_BONO.map((c) => c.porcentaje)).toEqual([5, 10, 15, 20, 25]);
    expect(CARTAS_BONO.map((c) => c.peso)).toEqual([35, 25, 20, 12, 8]);

    const sumaPesos = CARTAS_BONO.reduce((acc, c) => acc + c.peso, 0);
    expect(sumaPesos).toBe(100);
    for (let i = 1; i < CARTAS_BONO.length; i++) {
      expect(CARTAS_BONO[i].porcentaje).toBeGreaterThan(CARTAS_BONO[i - 1].porcentaje);
      expect(CARTAS_BONO[i].peso).toBeLessThan(CARTAS_BONO[i - 1].peso);
    }
  });

  it("sincroniza supabase/migrations/0013_edicion_round_robin.sql con códigos, stock 100 y sorteo ponderado", () => {
    const sql = readFileSync(join(process.cwd(), "supabase/migrations/0013_edicion_round_robin.sql"), "utf8");
    expect(sql).not.toContain("REEMPLAZAR_CODIGO_");
    for (const c of CARTAS_BONO) {
      expect(sql).toContain(`'${c.codigo}'`);
      expect(sql).toMatch(new RegExp(`codigo\\s*=\\s*'${c.codigo}'\\s*,\\s*porcentaje\\s*=\\s*${c.porcentaje}\\s*,\\s*disponibles\\s*=\\s*100\\s*,\\s*otorgados\\s*=\\s*0\\s*,\\s*peso\\s*=\\s*${c.peso}\\s+where\\s+id\\s*=\\s*${c.id};`));
    }
    expect(sql).toContain("add column if not exists peso");
    expect(sql).toContain("create or replace function public.reclamar_premio");
    expect(sql).toContain("v_azar := random();");
  });
});
