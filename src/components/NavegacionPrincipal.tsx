"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { BottomNav } from "@/components/BottomNav";
import { PANTALLAS } from "@/lib/deslizar";

const MARGEN_BORDE = 20; // el borde de la pantalla se deja libre para el gesto "atrás" del sistema
const DISTANCIA_ENTRADA = 110; // desde cuántos px del lado entra la pantalla nueva
const RECORRIDO = 240; // a partir de cuántos px de desplazamiento la pantalla ya está del todo apagada
const SALIDA = { duration: 0.22, ease: [0.32, 0.72, 0, 1] } as const; // frena al irse, como las pantallas del sistema
const RESORTE = { type: "spring", stiffness: 260, damping: 30 } as const;
const NO_DESLIZAR = "input, textarea, select, button[aria-pressed], [data-sin-deslizar], [role=dialog], dialog";
const ESPERA_MAX_MS = 2500; // si la pantalla nueva no llega (sin red), la actual vuelve a su sitio

/** true si el elemento (o uno de sus padres hasta la pantalla) tiene su propio desplazamiento horizontal */
function desplazaHorizontal(el: Element | null, tope: Element) {
  for (let e = el; e && e !== tope; e = e.parentElement) {
    const estilo = getComputedStyle(e);
    if ((estilo.overflowX === "auto" || estilo.overflowX === "scroll") && e.scrollWidth > e.clientWidth) return true;
  }
  return false;
}

type Gesto = { id: number; x0: number; y0: number; t0: number; horizontal: boolean };

/**
 * Capa común de Salas, Ranking, Colección y Perfil: la barra inferior queda fija y no se vuelve a crear al cambiar de pantalla,
 * y un deslizamiento horizontal del dedo pasa a la vecina. La pantalla nueva siempre entra desde el lado de su botón, sea cual sea
 * la forma de llegar (deslizar, tocar la barra o el gesto "atrás" del sistema), porque se deduce de la dirección entre las dos.
 */
export function NavegacionPrincipal({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const ruta = usePathname();
  const reduced = useReducedMotion();
  const indice = PANTALLAS.indexOf(ruta as (typeof PANTALLAS)[number]);

  const x = useMotionValue(0);
  const aparece = useMotionValue(1);
  // Cuánto va arrastrado el dedo (fracción del ancho): el resaltado de la barra inferior lo acompaña
  const arrastre = useMotionValue(0);
  const opacity = useTransform([x, aparece], ([px, a]) => (a as number) * Math.max(0, 1 - (Math.abs(px as number) / RECORRIDO) ** 2));
  const escala = useTransform(x, (px) => 1 - 0.05 * Math.min(1, Math.abs(px) / RECORRIDO));
  const capa = useRef<HTMLDivElement>(null);
  const gesto = useRef<Gesto | null>(null);
  const saliendo = useRef(false);
  const mostrada = useRef(indice);

  // Al cambiar de pantalla, antes de pintar: la nueva entra desde el lado de donde se viene
  useLayoutEffect(() => {
    if (mostrada.current === indice) return;
    const direccion = Math.sign(indice - mostrada.current);
    mostrada.current = indice;
    saliendo.current = false;
    // El arrastre lo reinicia la barra inferior, en el mismo instante en que fija su resaltado
    if (capa.current) capa.current.style.transformOrigin = "50% 50vh";
    if (reduced) {
      x.set(0);
      aparece.set(1);
      return;
    }
    x.set(direccion * DISTANCIA_ENTRADA);
    aparece.set(0);
    // velocity: 0 — si no, el resorte hereda la velocidad del salto y la pantalla se dispara hacia el otro lado
    const a = animate(x, 0, { ...RESORTE, velocity: 0 });
    const b = animate(aparece, 1, { duration: 0.3, ease: "easeOut" });
    return () => {
      a.stop();
      b.stop();
    };
  }, [indice, reduced, x, aparece]);

  const hayVecina = (dx: number) => PANTALLAS[indice + (dx < 0 ? 1 : -1)] !== undefined;
  const volver = () => {
    saliendo.current = false;
    animate(x, 0, RESORTE);
    animate(arrastre, 0, RESORTE);
  };

  function alBajar(e: React.PointerEvent<HTMLElement>) {
    if (e.pointerType !== "touch" || indice < 0 || !e.isPrimary || saliendo.current) return;
    if (e.clientX < MARGEN_BORDE || e.clientX > window.innerWidth - MARGEN_BORDE) return;
    const objetivo = e.target as Element;
    if (objetivo.closest(NO_DESLIZAR) || desplazaHorizontal(objetivo, e.currentTarget)) return;
    gesto.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), horizontal: false };
  }

  function alMover(e: React.PointerEvent<HTMLElement>) {
    const g = gesto.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x0;
    const dy = e.clientY - g.y0;
    if (!g.horizontal) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) gesto.current = null; // es un desplazamiento vertical
      else if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        g.horizontal = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      return;
    }
    const propio = hayVecina(dx) ? dx : dx * 0.22; // sin pantalla vecina el arrastre se resiste
    if (!reduced) x.set(propio);
    arrastre.set(propio / window.innerWidth);
  }

  async function alSoltar(e: React.PointerEvent<HTMLElement>) {
    const g = gesto.current;
    if (!g || g.id !== e.pointerId) return;
    gesto.current = null;
    if (!g.horizontal) return;
    const dx = e.clientX - g.x0;
    const velocidad = Math.abs(dx) / Math.max(1, performance.now() - g.t0);
    const cambia = hayVecina(dx) && (Math.abs(dx) > window.innerWidth * 0.28 || (velocidad > 0.5 && Math.abs(dx) > 40));
    if (!cambia) return volver();
    const destino = PANTALLAS[indice + (dx < 0 ? 1 : -1)];
    saliendo.current = true;
    if (!reduced) {
      // La pantalla termina de irse (encogiéndose alrededor de lo que se ve) y recién entonces entra la nueva
      if (capa.current) capa.current.style.transformOrigin = `50% ${window.scrollY + window.innerHeight / 2}px`;
      await Promise.all([animate(x, dx < 0 ? -RECORRIDO : RECORRIDO, SALIDA), animate(arrastre, dx < 0 ? -1 : 1, SALIDA)]);
    }
    router.push(destino);
    // Sin red la pantalla nueva puede no llegar: la actual no se queda apagada
    window.setTimeout(() => {
      if (saliendo.current && mostrada.current === indice) volver();
    }, ESPERA_MAX_MS);
  }

  return (
    <>
      {/* Recorta lo que se sale por los lados mientras una pantalla entra o sale: sin esto el navegador del teléfono ensancha la vista y la barra inferior se descuadra */}
      <div
        className="overflow-x-clip"
        style={{ touchAction: "pan-y" }}
        onPointerDown={alBajar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={() => {
          if (gesto.current?.horizontal) volver();
          gesto.current = null;
        }}
      >
        <motion.div ref={capa} data-deslizador style={{ x, scale: reduced ? 1 : escala, opacity: reduced ? 1 : opacity, transformOrigin: "50% 50vh" }}>
          {children}
        </motion.div>
      </div>
      <BottomNav active={ruta} arrastre={arrastre} />
    </>
  );
}
