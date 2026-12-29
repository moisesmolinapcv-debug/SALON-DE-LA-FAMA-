"use client";

import Link from "next/link";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { ParleySticker } from "@/components/ParleySticker";

const SIN_ARRASTRE = 0;
/** Ancho del hueco central con el sticker de Parley (Victor, v1.40): las 4 pestañas se reparten el resto. */
const CENTRO = 72;

const noop = () => () => {};
const URL_PARLEY_PC = "https://parley.la/";
const URL_PARLEY_MOVIL = "https://m.parley.la/";

const ITEMS = [
  { href: "/", label: "Salas", icon: "M4 20h16M6 20V9l6-5 6 5v11M10 20v-6h4v6" },
  { href: "/ranking", label: "Ranking", icon: "M5 20V11M12 20V5M19 20v-7" },
  { href: "/coleccion", label: "Colección", icon: "M5 4h10l4 4v12H5zM9 12h6M9 16h6" },
  { href: "/perfil", label: "Perfil", icon: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6" },
];

/** `arrastre` (fracción del ancho que lleva el dedo) hace que el resaltado acompañe el deslizamiento; sin él, solo sigue a la pantalla activa. */
export function BottomNav({ active, arrastre }: { active: string; arrastre?: MotionValue<number> }) {
  const movil = useSyncExternalStore(noop, () => /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent), () => false);
  const urlParley = movil ? URL_PARLEY_MOVIL : URL_PARLEY_PC;
  const reduced = useReducedMotion();
  const indice = ITEMS.findIndex((it) => it.href === active);
  const base = useMotionValue(indice);
  const sinArrastre = useMotionValue(SIN_ARRASTRE);
  const dedo = arrastre ?? sinArrastre;
  // Mientras el dedo arrastra la pantalla, el resaltado la acompaña hacia la vecina
  const posicion = useTransform([base, dedo], ([b, f]) => Math.min(ITEMS.length - 1, Math.max(0, (b as number) - (f as number))));
  // El resaltado salta el hueco del sticker al pasar de Ranking a Colección (y lo cruza suave mientras arrastra el dedo)
  const izquierda = useTransform(posicion, (p) => `calc(${p} * (100% - ${CENTRO}px) / 4 + ${Math.min(1, Math.max(0, p - 1)) * CENTRO}px)`);

  // Esta barra no se vuelve a crear al cambiar de pantalla. Antes de pintar, el resaltado se deja donde ya se ve (lo que pone el
  // dedo y la base se suman) y el arrastre vuelve a 0 en el mismo instante: así no salta hacia atrás ni parpadea, y desde ahí
  // se desliza solo hasta la pantalla nueva.
  useLayoutEffect(() => {
    if (indice < 0) return;
    base.set(posicion.get());
    dedo.set(0);
    if (reduced) {
      base.set(indice);
      return;
    }
    const mov = animate(base, indice, { type: "spring", stiffness: 380, damping: 30, velocity: 0 });
    return () => mov.stop();
  }, [base, dedo, posicion, indice, reduced]);

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/30 bg-navy-950/97"
      style={{ paddingBottom: "var(--safe-bottom)" }}
    >
      <ul className="relative mx-auto grid max-w-md" style={{ gridTemplateColumns: `1fr 1fr ${CENTRO}px 1fr 1fr` }}>
        {indice >= 0 && (
          <motion.li aria-hidden className="pointer-events-none absolute inset-y-0" style={{ left: izquierda, width: `calc((100% - ${CENTRO}px) / 4)` }}>
            <span className="absolute inset-x-2 top-0 h-[3px] rounded-b-full bg-gold-bright shadow-[0_0_12px_rgba(216,183,120,0.9)]" />
            <span className="absolute inset-0 bg-[radial-gradient(60%_90%_at_50%_0%,rgba(216,183,120,0.22),transparent)]" />
          </motion.li>
        )}
        {ITEMS.map((it, i) => {
          const on = it.href === active;
          return (
            <li key={it.href} style={{ gridColumn: i < 2 ? i + 1 : i + 2, gridRow: 1 }}>
              <Link
                href={it.href}
                aria-current={on ? "page" : undefined}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[12px] font-semibold uppercase tracking-wider ${
                  on ? "text-gold-bright" : "text-cream-dim"
                }`}
              >
                <svg viewBox="0 0 24 24" className={`h-6 w-6 transition-transform duration-200 ${on ? "scale-110" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={it.icon} />
                </svg>
                {it.label}
              </Link>
            </li>
          );
        })}
        {/* Marca del patrocinante en el centro: enlace oficial a Parley (móvil o PC) */}
        <li className="grid select-none place-items-center" style={{ gridColumn: 3, gridRow: 1 }}>
          <a
            href={urlParley}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Parley"
            className="flex min-h-14 w-full items-center justify-center transition-opacity hover:opacity-90 active:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            <ParleySticker className="!h-[20px] drop-shadow-[0_2px_4px_rgba(0,0,0,0.55)]" />
          </a>
        </li>
      </ul>
    </nav>
  );
}
