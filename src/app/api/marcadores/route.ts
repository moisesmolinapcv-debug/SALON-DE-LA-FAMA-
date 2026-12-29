import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { elegirJornada, leerCalendario, segundosDeCache, urlCalendario } from "@/lib/marcadores";

/** Calendario de ayer a una semana adelante. La clave del caché es el medio minuto: como mucho dos consultas a MLB por minuto. */
async function traerCalendario(medioMinuto: number) {
  "use cache";
  cacheLife({ stale: 15, revalidate: 30, expire: 120 });
  const res = await fetch(urlCalendario(process.env.MLB_API_BASE ?? "https://statsapi.mlb.com", medioMinuto * 30_000), { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`MLB respondió ${res.status}`);
  const juegos = leerCalendario(await res.json());
  if (!juegos) throw new Error("Calendario de MLB con forma inesperada");
  return juegos;
}

export async function GET() {
  // Interruptor: con MARCADORES_APAGADOS=1 la barra desaparece del lobby sin tocar el código
  if (process.env.MARCADORES_APAGADOS === "1") return new Response(null, { status: 204 });
  await connection();
  const ahora = Date.now();
  try {
    const juegos = await traerCalendario(Math.floor(ahora / 30_000));
    const jornada = elegirJornada(juegos, ahora);
    // Con juegos en vivo la copia dura 30 segundos; sin ellos, hasta 10 minutos (lo decide segundosDeCache)
    const seg = segundosDeCache(jornada, ahora);
    if (!jornada) return new Response(null, { status: 204, headers: { "Cache-Control": `public, max-age=${Math.min(seg, 300)}, s-maxage=${seg}` } });
    return Response.json(jornada, { headers: { "Cache-Control": `public, max-age=${Math.min(seg, 30)}, s-maxage=${seg}` } });
  } catch {
    return Response.json({ error: "sin_datos" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
