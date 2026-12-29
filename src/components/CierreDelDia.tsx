"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { Countdown } from "@/components/Countdown";
import { dailyKey } from "@/lib/daily";
import { useStored, useStoredJoined } from "@/lib/daily-store";
import { MODES } from "@/lib/modes";
import { LIBRES_POR_DIA } from "@/lib/millonario";
import { CLAVE_PROGRESO, MODOS_DEL_DIA, leerProgreso, rachaVigente } from "@/lib/progreso";

/**
 * Placa de «taquilla cerrada» al final de la carta de un reto del día ya hecho (PLAN v1.32): invita a volver mañana,
 * cuenta cuántas salas lleva hoy, la racha y manda a la siguiente sala pendiente. En El Millonario también ofrece el juego libre.
 */
export function CierreDelDia({ modeId }: { modeId: string }) {
  const dia = useSyncExternalStore(() => () => {}, dailyKey, () => "");
  const jugados = useStoredJoined(MODOS_DEL_DIA.map((m) => `sdlf:${m}:${dia}`));
  const progreso = leerProgreso(useStored(CLAVE_PROGRESO));

  const hechos = useMemo(() => {
    const partes = jugados.split("\u0001");
    const set = new Set<string>(MODOS_DEL_DIA.filter((_, i) => partes[i]));
    set.add(modeId); // el que se acaba de terminar cuenta aunque su guardado aún no haya llegado
    return set;
  }, [jugados, modeId]);

  if (!dia) return null;
  const siguiente = MODES.find((m) => m.playable && !hechos.has(m.id));
  const racha = rachaVigente(progreso, dia).dias;
  const libresUsadas = progreso.hoy.dia === dia ? progreso.hoy.libres : 0;
  const libresQuedan = Math.max(0, LIBRES_POR_DIA - libresUsadas);

  return (
    <section aria-label="Taquilla cerrada" className="plaque mt-5 w-full px-5 pb-5 pt-4 text-center">
      <span className="rivet left-2.5 top-2.5" />
      <span className="rivet right-2.5 top-2.5" />
      <span className="rivet bottom-2.5 left-2.5" />
      <span className="rivet bottom-2.5 right-2.5" />
      <p className="t-plaque plaque-engraved text-[12px] font-extrabold">Taquilla cerrada por hoy</p>
      <h2 className="t-marquee plaque-engraved mt-1 text-[24px]">¡Te esperamos mañana!</h2>
      <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-ink/85 px-3 py-1.5 text-cream">
        <span className="text-[13px] uppercase tracking-widest text-cream-dim">Nuevo reto en</span>
        <span className="text-lg font-bold text-gold-bright">
          <Countdown />
        </span>
      </div>

      <ul className="mt-3 grid gap-1 text-[15px] font-semibold leading-snug text-ink">
        <li>{hechos.size >= MODOS_DEL_DIA.length ? "¡Completaste las 5 salas de hoy!" : `Hoy llevas ${hechos.size} de ${MODOS_DEL_DIA.length} salas.`}</li>
        {racha > 0 && (
          <li>
            Llevas {racha} {racha === 1 ? "hit seguido" : "hits seguidos"}. Vuelve mañana para llegar a {racha + 1}.
          </li>
        )}
        {hechos.size >= MODOS_DEL_DIA.length && progreso.protectores > 0 && <li>Tus protectores de racha: {progreso.protectores}.</li>}
      </ul>

      {siguiente && (
        <Link href={`/jugar/${siguiente.id}`} className="t-marquee mt-4 grid min-h-12 place-items-center rounded-xl bg-ink text-[16px] text-gold-bright shadow">
          Ir a {siguiente.title}
        </Link>
      )}
      {modeId === "millonario" &&
        (libresQuedan > 0 ? (
          <Link href="/jugar/millonario/libre" className="mt-2 grid min-h-11 place-items-center rounded-xl border-2 border-ink/60 text-[15px] font-semibold uppercase tracking-wider text-ink">
            Juego libre · {libresQuedan === 1 ? "queda 1" : `quedan ${libresQuedan}`}
          </Link>
        ) : (
          <p className="mt-3 text-[13px] text-ink/80">Tus {LIBRES_POR_DIA} partidas libres de hoy ya se jugaron. Mañana habrá {LIBRES_POR_DIA} nuevas.</p>
        ))}
    </section>
  );
}
