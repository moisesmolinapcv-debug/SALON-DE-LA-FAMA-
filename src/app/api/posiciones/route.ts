import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { LIGA_LVBP, elegirTablaTemporada, leerPosiciones, leerResultadosPorTipo, temporadaDe } from "@/lib/posiciones";

const BASE = () => process.env.MLB_API_BASE ?? "https://statsapi.mlb.com";

async function pedir(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`MLB respondió ${res.status}`);
  return res.json();
}

/** Calendario completo de la temporada (regular + comodín + round robin + final): una consulta a MLB por minuto como mucho. */
async function traerCalendario(temporada: number, minuto: number) {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  void minuto;
  return pedir(`${BASE()}/api/v1/schedule?sportId=17&leagueId=${LIGA_LVBP}&season=${temporada}`);
}

/**
 * Tabla oficial de MLB (respaldo de temporada regular). La clave del caché es la cantidad de juegos terminados.
 */
async function traerTabla(temporada: number, terminados: number, bloque: number) {
  "use cache";
  cacheLife({ stale: 60, revalidate: 600, expire: 3600 });
  void terminados;
  void bloque;
  const datos = leerPosiciones(await pedir(`${BASE()}/api/v1/standings?leagueId=${LIGA_LVBP}&season=${temporada}`));
  if (!datos) throw new Error("Respuesta de MLB con forma inesperada");
  return datos;
}

export async function GET() {
  // Interruptor: con POSICIONES_APAGADAS=1 la tabla desaparece del lobby sin tocar el código
  if (process.env.POSICIONES_APAGADAS === "1") return new Response(null, { status: 204 });
  await connection();
  const ahora = Date.now();
  const temporada = temporadaDe(ahora);
  const calendario = await traerCalendario(temporada, Math.floor(ahora / 60_000)).catch(() => null);
  const terminados = calendario ? (leerResultadosPorTipo(calendario, "R")?.length ?? -1) : -1;
  const api = await traerTabla(temporada, terminados, Math.floor(ahora / 600_000)).catch(() => null);
  const elegida = elegirTablaTemporada(api, calendario);
  if (!elegida) return Response.json({ error: "sin_datos" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  return Response.json({ ...elegida.tabla, calculada: elegida.calculada }, { headers: { "Cache-Control": "public, max-age=30, s-maxage=60" } });
}
