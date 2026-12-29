"use client";

import Link from "next/link";
import { dailyKey } from "@/lib/daily";
import { useMounted, useStored } from "@/lib/daily-store";
import { CLAVE_PROGRESO, MODOS_DEL_DIA, leerProgreso, rachaVigente, retosHoy } from "@/lib/progreso";

/** Racha ("hits seguidos") y retos del día en la barra superior del lobby. */
export function RachaBadge() {
  const mounted = useMounted();
  const p = leerProgreso(useStored(CLAVE_PROGRESO));
  const hoy = mounted ? dailyKey() : "1970-01-01";
  const r = rachaVigente(p, hoy);
  const hechos = mounted ? retosHoy(p, hoy) : 0;
  return (
    <Link href="/perfil" className="t-stat rounded-full border border-gold/40 bg-navy-800 px-3 py-1 text-sm font-semibold text-cream" aria-label={`${r.dias} ${r.dias === 1 ? "hit seguido" : "hits seguidos"}, ${hechos} de ${MODOS_DEL_DIA.length} retos de hoy`}>
      <span className="text-gold-bright">⚾</span> {r.dias} {r.dias === 1 ? "hit seguido" : "hits seguidos"} · {hechos}/{MODOS_DEL_DIA.length}
    </Link>
  );
}
