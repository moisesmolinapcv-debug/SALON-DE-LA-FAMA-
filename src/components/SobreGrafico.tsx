"use client";

import { motion } from "motion/react";

/** El sobre sorpresa de Salón de la Fama (cerrado), sin interacción propia. */
export function SobreGrafico({ holoX }: { holoX?: import("motion/react").MotionValue<string> }) {
  return (
    <div className="relative aspect-[5/7] w-[210px] select-none rounded-[10px] shadow-[0_18px_34px_rgba(0,0,0,0.55)]" role="img" aria-label="Sobre sorpresa del Salón de la Fama, cerrado">
      <div className="absolute inset-0 overflow-hidden rounded-[10px] border-2 border-gold-deep/80 bg-[linear-gradient(160deg,#27406b_0%,#14233f_55%,#0c1830_100%)]">
        <div aria-hidden className="absolute inset-x-0 top-0 h-5 bg-[repeating-linear-gradient(90deg,#d8b778_0_5px,#8a6a2e_5px_10px)] opacity-90" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-5 bg-[repeating-linear-gradient(90deg,#d8b778_0_5px,#8a6a2e_5px_10px)] opacity-90" />
        <div className="absolute inset-x-0 top-[24%] flex flex-col items-center px-4 text-center">
          <span aria-hidden className="text-[40px] leading-none text-gold-bright drop-shadow-[0_2px_0_rgba(0,0,0,0.6)]">★</span>
          <span className="t-marquee mt-2 text-[19px] leading-tight text-cream [text-wrap:balance]">Salón de la Fama</span>
          <span className="t-script mt-1 text-[22px] leading-none text-gold-bright">sobre sorpresa</span>
          <span className="mt-3 text-[12px] font-semibold uppercase tracking-[0.2em] text-cream-dim">1 carta de bono</span>
        </div>
        {holoX ? <motion.div className="holo pointer-events-none" style={{ x: holoX }} aria-hidden /> : <div className="holo pointer-events-none" aria-hidden />}
      </div>
    </div>
  );
}
