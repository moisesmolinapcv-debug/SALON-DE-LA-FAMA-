"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useSyncExternalStore } from "react";
import { dailyKey } from "@/lib/daily";
import { leerJson, useStored } from "@/lib/daily-store";
import type { Mode } from "@/lib/modes";
import { ModeGlyph } from "./ModeGlyph";
import { useInclinacionConScroll } from "./useInclinacion";

// Carta coleccionable de una sala. Se inclina y brilla con: el ratón (PC), el dedo al arrastrarla
// en horizontal, el giroscopio del teléfono (opcional) y el avance del scroll (siempre, sin permisos).
export function CollectibleCard({ mode, index }: { mode: Mode; index: number }) {
  const { ref, rotateX, rotateY, holoX, eventos } = useInclinacionConScroll({ giroY: 12, giroX: 10, holoH: 24, holoV: 14 });

  const number = String(mode.number).padStart(2, "0");
  // Si hoy ya se jugó esta sala: la carta se apaga y lleva el sello de «jugado» con las carreras
  const dia = useSyncExternalStore(() => () => {}, dailyKey, () => "");
  const hecho = leerJson<{ runs?: number }>(useStored(dia && mode.playable ? `sdlf:${mode.id}:${dia}` : null));
  const runs = hecho ? Math.max(0, Math.round(Number(hecho.runs) || 0)) : null;

  const card = (
    <motion.div
      ref={ref}
      {...eventos}
      initial={{ opacity: 0, y: 24, rotate: index % 2 ? 2 : -2 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ delay: 0.08 * index, type: "spring", stiffness: 180, damping: 20 }}
      whileTap={{ scale: 0.97 }}
      style={{ rotateX, rotateY, transformPerspective: 700, touchAction: "pan-y" }}
      className="relative aspect-[5/7] w-full select-none will-change-transform rounded-[14px] bg-cream p-[6px] shadow-[0_14px_30px_rgba(0,0,0,0.5)]"
    >
      {/* Marco interior de la carta */}
      <div className="relative flex h-full flex-col overflow-hidden rounded-[9px] border-2 border-gold-deep/70 bg-navy-800">
        {/* Número de carta */}
        <div aria-hidden className="flex items-center justify-between px-2.5 pt-2 text-[11px] font-semibold tracking-[0.18em] text-gold-bright t-stat">
          <span>Nº {number}</span>
          <span aria-hidden>★ ★ ★</span>
        </div>

        {/* Medallón */}
        <div className="relative mx-auto mt-2 grid aspect-square w-[62%] place-items-center rounded-full border-[3px] border-gold-bright/80 bg-[radial-gradient(circle_at_35%_30%,#2c3f61,#0e1b31)] text-cream shadow-[inset_0_0_0_4px_rgba(14,27,49,0.9),inset_0_0_0_5px_rgba(216,183,120,0.5)]">
          <ModeGlyph id={mode.id} className="w-[52%]" />
        </div>

        {/* Franja diagonal estilo carta de los 70 */}
        <div
          className="absolute -left-6 bottom-[30%] h-7 w-[150%] -rotate-[8deg] opacity-90"
          style={{ background: mode.band }}
          aria-hidden
        />

        {/* Pie con título */}
        <div className="relative mt-auto px-2 pb-2.5 text-center">
          <p className="t-script -mb-0.5 text-[15px] leading-none text-gold-bright drop-shadow-[0_1px_0_rgba(0,0,0,0.6)]">
            {mode.script}
          </p>
          <h3 className="t-marquee mt-1 rounded-md bg-cream px-1 py-1.5 text-[13px] text-navy-800 [text-wrap:balance]">
            {mode.title}
          </h3>
        </div>

        {/* Brillo holográfico (apagado si ya se jugó hoy) */}
        {runs === null && <motion.div className="holo pointer-events-none" style={{ x: holoX }} aria-hidden />}

        {runs !== null && (
          <>
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-navy-950/40" />
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[50%] grid place-items-center">
              <div className="-rotate-[14deg] rounded-md border-[3px] border-double border-gold/90 bg-navy-950/35 px-2.5 py-1 text-center text-gold/95 shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
                <p className="t-marquee text-[18px] leading-none tracking-wider">JUGADO</p>
                <p className="t-stat mt-0.5 text-[11px] font-bold tracking-[0.16em]">
                  {runs} {runs === 1 ? "CARRERA" : "CARRERAS"}
                </p>
              </div>
            </div>
          </>
        )}

        {!mode.playable && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-navy-950/45">
            <span className="t-plaque -rotate-12 rounded border-2 border-cream/80 px-2 py-0.5 text-[11px] font-extrabold text-cream/90">
              Próximamente
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );

  return (
    <Link
      href={mode.playable ? `/jugar/${mode.id}` : `/sala/${mode.id}`}
      className="block rounded-[14px]"
    >
      {card}
      <span className="sr-only">
        {mode.blurb}
        {mode.playable ? "" : " Próximamente."}
        {runs !== null && ` Jugado hoy: ${runs} ${runs === 1 ? "carrera" : "carreras"}.`}
      </span>
    </Link>
  );
}
