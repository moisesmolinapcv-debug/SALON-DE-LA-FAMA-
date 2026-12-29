"use client";

import { useEffect, useRef } from "react";
import { animate, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { useTilt } from "./TiltProvider";

// dedo: "mantener" inclina la carta solo al dejar el dedo quieto sobre ella (así un deslizamiento cambia de pantalla sin mover la carta); "arrastre" la inclina al arrastrar
type Opciones = { giroY?: number; giroX?: number; holoH?: number; holoV?: number; dedo?: "mantener" | "arrastre" };

// Inclinación con el dedo, el ratón y el giroscopio (la usan las cartas del lobby, el sobre y el estuche).
// Pensada para que el desplazamiento siga fluido en móvil: el giroscopio solo mueve la carta mientras está
// en pantalla (y deja de hacerlo mientras se desliza el scroll, ver TiltProvider), y un dedo que apenas
// se posa no la inclina hasta que se queda quieto: así un deslizamiento que empieza sobre la carta no la anima.
function useNucleo({ giroY = 16, giroX = 14, dedo = "mantener" }: Opciones) {
  const reduced = useReducedMotion();
  const tilt = useTilt();
  const ref = useRef<HTMLDivElement>(null);
  const touching = useRef(false);
  const espera = useRef<number | undefined>(undefined);
  const inicio = useRef({ x: 0, y: 0 });
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const sx = useSpring(px, { stiffness: 220, damping: 18 });
  const sy = useSpring(py, { stiffness: 220, damping: 18 });
  const rotateY = useTransform(sx, [0, 1], [-giroY, giroY]);
  const rotateX = useTransform(sy, [0, 1], [giroX, -giroX]);
  // El arcoíris corre en sentido contrario al brillo dorado: se ve más profundo
  const arcoX = useTransform(sx, [0, 1], ["22%", "-22%"]);

  // El giroscopio mueve la carta mientras nadie la toca y mientras está a la vista
  useEffect(() => {
    const el = ref.current;
    if (!tilt || !el) return;
    let soltar: (() => void) | null = null;
    const seguir = () => {
      if (soltar) return;
      px.set(tilt.gx.get());
      py.set(tilt.gy.get());
      const offX = tilt.gx.on("change", (v) => !touching.current && px.set(v));
      const offY = tilt.gy.on("change", (v) => !touching.current && py.set(v));
      soltar = () => {
        offX();
        offY();
        soltar = null;
      };
    };
    if (typeof IntersectionObserver === "undefined") {
      seguir();
      return () => soltar?.();
    }
    const vigia = new IntersectionObserver(([e]) => (e.isIntersecting ? seguir() : soltar?.()), { rootMargin: "80px" });
    vigia.observe(el);
    return () => {
      vigia.disconnect();
      soltar?.();
    };
  }, [tilt, px, py]);

  useEffect(() => () => window.clearTimeout(espera.current), []);

  const apuntar = (r: DOMRect, x: number, y: number) => {
    px.set((x - r.left) / r.width);
    py.set((y - r.top) / r.height);
  };
  const mover = (e: React.PointerEvent<HTMLElement>) => apuntar(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY);
  const arrastrar = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === "touch") {
      if (dedo === "mantener") {
        // Si el dedo se mueve ya no es "mantener": se cancela la inclinación pendiente
        if (Math.hypot(e.clientX - inicio.current.x, e.clientY - inicio.current.y) > 8) window.clearTimeout(espera.current);
        return;
      }
      // Con el dedo solo cuenta el arrastre horizontal; el vertical es un desplazamiento de la pantalla y no debe animar la carta
      const dx = Math.abs(e.clientX - inicio.current.x);
      const dy = Math.abs(e.clientY - inicio.current.y);
      if (dy >= dx) return;
      window.clearTimeout(espera.current);
    }
    mover(e);
  };
  const reposo = () => {
    window.clearTimeout(espera.current);
    touching.current = false;
    px.set(tilt ? tilt.gx.get() : 0.5);
    py.set(tilt ? tilt.gy.get() : 0.5);
  };
  const eventos = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType !== "touch") return mover(e);
      touching.current = true;
      inicio.current = { x: e.clientX, y: e.clientY };
      const r = e.currentTarget.getBoundingClientRect();
      const { clientX, clientY } = e;
      window.clearTimeout(espera.current);
      espera.current = window.setTimeout(() => apuntar(r, clientX, clientY), 120);
    },
    onPointerMove: reduced ? undefined : arrastrar,
    onPointerLeave: reposo,
    onPointerUp: reposo,
    onPointerCancel: reposo,
  };
  return { ref, rotateX, rotateY, arcoX, sx, sy, eventos, reduced: Boolean(reduced) };
}

const posicionDelBrillo = (a: number, c: number, extra: number, { holoH = 34, holoV = 18 }: Opciones) => `${(0.5 - a) * holoH + (0.5 - c) * holoV + extra}%`;

/**
 * Para cartas grandes (estuche del bono, sobre, escena de apertura). El brillo responde solo a la inclinación: atarlo al scroll
 * obligaba a redibujar la carta en cada cuadro mientras pasaba por la pantalla (medido: −28 % de dibujo y menos tirones sin ese vínculo).
 * En su lugar da un destello único cuando la carta entra a la vista por primera vez.
 */
export function useInclinacion(opciones: Opciones = {}) {
  const nucleo = useNucleo(opciones);
  const { ref, sx, sy, reduced } = nucleo;
  const destello = useMotionValue(0.5);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced || typeof IntersectionObserver === "undefined") return;
    let anim: ReturnType<typeof animate> | undefined;
    const vigia = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      vigia.disconnect();
      anim = animate(destello, [0.5, 0, 1, 0.5], { duration: 1.3, ease: "easeInOut" });
    }, { threshold: 0.4 });
    vigia.observe(el);
    return () => {
      vigia.disconnect();
      anim?.stop();
    };
  }, [ref, reduced, destello]);
  const holoX = useTransform([sx, sy, destello], ([a, c, d]) => posicionDelBrillo(a as number, c as number, (0.5 - (d as number)) * 40, opciones));
  return { ...nucleo, holoX };
}

/** Para las cartas pequeñas de las salas: además de la inclinación, el brillo corre con el avance del scroll. */
export function useInclinacionConScroll(opciones: Opciones = {}) {
  const nucleo = useNucleo(opciones);
  const { ref, sx, sy, reduced } = nucleo;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const holoX: MotionValue<string> = useTransform([sx, sy, scrollYProgress], ([a, c, b]) => posicionDelBrillo(a as number, c as number, (0.5 - (b as number)) * (reduced ? 0 : 40), opciones));
  return { ...nucleo, holoX };
}
