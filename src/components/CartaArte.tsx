"use client";

import { motion } from "motion/react";
import type { CartaBono } from "@/lib/cartas-bono";
import { retratoSvg } from "@/lib/retrato";
import { Countdown } from "./Countdown";
import { useInclinacion } from "./useInclinacion";

type Desplazamiento = ReturnType<typeof useInclinacion>["holoX"];

/** Retrato ilustrado del jugador (silueta estilo carta de los 70, propia de Salón de la Fama). */
function Retrato({ carta }: { carta: CartaBono }) {
  return (
    <div
      aria-hidden
      className="absolute inset-0 [&>svg]:h-full [&>svg]:w-full"
      dangerouslySetInnerHTML={{ __html: retratoSvg(carta.id, carta.color, carta.color2) }}
    />
  );
}

/** Reverso de la carta: lo que se ve mientras sale del sobre. */
export function DorsoCarta({ carta }: { carta: CartaBono }) {
  return (
    <div
      style={{ background: `linear-gradient(135deg, ${carta.color}, ${carta.color2})`, boxShadow: `0 0 28px ${carta.color}cc` }}
      className="relative aspect-[5/7] w-full rounded-[14px] p-[6px]"
      aria-hidden
    >
      <div
        className="grid h-full place-items-center rounded-[9px] border-2 text-center"
        style={{
          borderColor: `${carta.color}aa`,
          background: "repeating-linear-gradient(45deg, #14233f 0 10px, #182a4a 10px 20px)",
        }}
      >
        <div>
          <p className="text-[54px] leading-none" style={{ color: carta.color }}>★</p>
          <p className="t-marquee mt-2 text-[15px] leading-tight text-cream">Salón<br />de la Fama</p>
        </div>
      </div>
    </div>
  );
}

/** La carta en sí (sin inclinación propia): retrato, datos verificados, bono y brillo holográfico según su rareza. */
export function CaraCarta({ carta, holoX, arcoX }: { carta: CartaBono; holoX: Desplazamiento; arcoX: Desplazamiento }) {
  const brillante = carta.id >= 4;
  const j = carta.jugador;
  return (
    <div
      style={{
        width: 220,
        background: `linear-gradient(135deg, ${carta.color}, ${carta.color2})`,
        boxShadow: `0 8px 16px rgba(0,0,0,0.5), 0 0 ${6 + carta.id * 3}px ${carta.color}${brillante ? "" : "99"}`,
      }}
      className="relative aspect-[5/7] max-w-full select-none rounded-[14px] p-[6px]"
      role="img"
      aria-label={`Carta de ${carta.nombre}${j.posicion ? `, ${j.posicion}` : ""}, rareza ${carta.etiqueta}: ${carta.porcentaje} por ciento de bono`}
    >
      <div className="relative flex h-full flex-col overflow-hidden rounded-[9px] border-2 bg-navy-800" style={{ borderColor: `${carta.color}aa` }}>
        <div aria-hidden className="flex items-center justify-between px-2.5 pt-1.5 text-[11px] font-semibold tracking-[0.18em] t-stat" style={{ color: carta.color }}>
          <span>Nº {carta.id}/5</span>
          <span>{"★".repeat(carta.id)}</span>
        </div>
        {/* Ventana del retrato */}
        <div className="relative mx-2 mt-1 h-[41%] overflow-hidden rounded-[6px] border" style={{ borderColor: `${carta.color}cc` }}>
          <Retrato carta={carta} />
        </div>
        <div className="px-2 pt-1.5 text-center">
          <p className="t-marquee text-[15px] leading-[1.05] text-cream [text-wrap:balance]">{carta.nombre}</p>
          {(j.posicion || j.equipos) && (
            <p className="mt-0.5 text-[9.5px] font-semibold uppercase leading-tight tracking-[0.12em] [text-wrap:balance]" style={{ color: carta.color }}>
              {[j.posicion, j.equipos].filter(Boolean).join(" · ")}
            </p>
          )}
          {j.dato && <p className="mt-1 text-[10.5px] leading-tight text-cream-dim [text-wrap:balance]">{j.dato}</p>}
        </div>
        {/* Franja del bono */}
        <div className="mt-auto flex items-center justify-between gap-2 px-2.5 pb-2">
          <p className="t-marquee text-[32px] leading-none text-cream drop-shadow-[0_2px_0_rgba(0,0,0,0.55)]">{carta.porcentaje}%</p>
          <div className="text-right">
            <p className="t-marquee text-[11px] leading-none tracking-[0.2em] text-cream">DE BONO</p>
            <p className="t-plaque mt-1 rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink" style={{ background: carta.color }}>
              {carta.etiqueta}
            </p>
          </div>
        </div>
        <motion.div className="holo pointer-events-none" style={{ x: holoX }} aria-hidden />
        {brillante && <motion.div className="holo-arcoiris pointer-events-none" style={{ x: arcoX, opacity: carta.id === 5 ? 0.55 : 0.35 }} aria-hidden />}
      </div>
    </div>
  );
}

/** Carta suelta con inclinación propia (la usa la escena de apertura). */
export function CartaInclinable({ carta, escala = 1 }: { carta: CartaBono; escala?: number }) {
  const { ref, rotateX, rotateY, holoX, arcoX, eventos } = useInclinacion({ dedo: "arrastre" });
  return (
    <div style={{ width: 220 * escala, height: 308 * escala }}>
      <motion.div
        ref={ref}
        {...eventos}
        style={{ rotateX, rotateY, transformPerspective: 700, touchAction: "none", transformOrigin: "top left", scale: escala, width: 220 }}
      >
        <CaraCarta carta={carta} holoX={holoX} arcoX={arcoX} />
      </motion.div>
    </div>
  );
}

/** Carta ya ganada, guardada en su estuche coleccionable: etiqueta con la serie, plástico rígido y reflejo de vidrio. */
export function Estuche({ carta, serie, extra }: { carta: CartaBono; serie: string | null; extra?: React.ReactNode }) {
  const { ref, rotateX, rotateY, holoX, arcoX, eventos } = useInclinacion();
  return (
    <div className="flex flex-col items-center">
      <motion.div
        ref={ref}
        {...eventos}
        style={{ rotateX, rotateY, transformPerspective: 800, touchAction: "pan-y" }}
        className="relative w-[256px] select-none rounded-[18px] border border-white/25 bg-[linear-gradient(145deg,rgba(255,255,255,0.22),rgba(255,255,255,0.06)_40%,rgba(255,255,255,0.16))] p-[9px] shadow-[0_10px_18px_rgba(0,0,0,0.5)]"
      >
        {/* Etiqueta del estuche */}
        <div className="mb-[7px] flex items-stretch gap-2 rounded-[7px] border border-gold-deep/70 bg-cream px-2 py-1.5 text-left text-navy-900">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[9px] font-bold uppercase tracking-[0.14em]">Salón de la Fama · Bono del día</p>
            <p className="t-marquee truncate text-[13px] leading-tight">{carta.nombre}</p>
            <div aria-hidden className="mt-1 h-[10px] bg-[repeating-linear-gradient(90deg,#14233f_0_1px,transparent_1px_3px,#14233f_3px_5px,transparent_5px_6px)] opacity-70" />
            {serie && <p className="t-stat mt-0.5 text-[9px] tracking-[0.12em]">{serie}</p>}
          </div>
          <div className="grid w-[46px] place-items-center rounded-[5px] text-center text-ink" style={{ background: carta.color }}>
            <span className="t-marquee text-[9px] leading-none">{carta.etiqueta}</span>
            <span className="t-marquee -mt-2 text-[22px] leading-none">{carta.id}</span>
          </div>
        </div>
        <div className="grid place-items-center rounded-[10px] bg-navy-950/70 p-[10px] border border-black/40">
          <CaraCarta carta={carta} holoX={holoX} arcoX={arcoX} />
        </div>
        {/* Reflejo del vidrio: una franja de luz que cruza el estuche al inclinarlo */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[18px]">
          <motion.div
            className="absolute inset-y-0 -inset-x-1/2 bg-[linear-gradient(105deg,transparent_42%,rgba(255,255,255,0.22)_50%,transparent_58%)]"
            style={{ x: holoX }}
          />
        </div>
      </motion.div>
      <p className="mt-3 text-center text-[13px] text-cream-dim">
        Esta carta vence hoy a la medianoche (hora de Venezuela). Te quedan <Countdown />
      </p>
      {extra}
    </div>
  );
}
