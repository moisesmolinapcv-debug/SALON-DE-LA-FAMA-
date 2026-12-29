"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { CartaBono } from "@/lib/cartas-bono";
import { compartirImagen, crearImagenCarta } from "@/lib/imagen";
import { isMuted, playCorte, playRevela, playSuspenso, setMuted } from "@/lib/sound";
import { CartaInclinable, DorsoCarta } from "./CartaArte";
import { SobreGrafico } from "./SobreGrafico";

// Escena de apertura (PLAN v1.14, S2/S5): el jugador traza una línea para rasgar el sobre, la carta asoma
// boca abajo con el borde brillando del color de su rareza y, tras una pausa que crece con la rareza, se revela.
// Platino y Leyenda cambian toda la escena: fondo negro, destello y lluvia de estrellas.

type Fase = "sobre" | "luz" | "suspenso" | "revela";
const SUSPENSO_MS = [600, 800, 1100, 1700, 2200];
const LLUVIA = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 13) % 17) / 10,
  dur: 2.6 + ((i * 7) % 12) / 10,
  giro: ((i * 53) % 90) - 45,
  forma: i % 3 === 0 ? "★" : i % 3 === 1 ? "✦" : "▮",
}));
const CHISPAS = Array.from({ length: 28 }, (_, i) => ({ a: (i / 28) * Math.PI * 2, r: 120 + ((i * 29) % 90) }));

export function CeremoniaSobre({ carta, serie, onRevelada, onCerrar }: { carta: CartaBono; serie: string | null; onRevelada: () => void; onCerrar: () => void }) {
  const reduced = Boolean(useReducedMotion());
  const [fase, setFase] = useState<Fase>("sobre");
  const [corteY, setCorteY] = useState(0.22);
  const [trazo, setTrazo] = useState<[number, number][]>([]);
  const [fallo, setFallo] = useState(false);
  const [silencio, setSilencio] = useState(isMuted);
  const [aviso, setAviso] = useState<string | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);
  const paquete = useRef<HTMLDivElement>(null);
  const dialogo = useRef<HTMLDivElement>(null);
  const rara = carta.id >= 4;

  useEffect(() => {
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogo.current?.focus();
    return () => {
      document.body.style.overflow = previo;
    };
  }, []);

  function cerrar() {
    if (fase === "sobre" || fase === "revela") onCerrar();
  }

  function vibrar(patron: number[]) {
    try {
      navigator.vibrate?.(reduced ? 0 : patron);
    } catch {
      // sin vibración en este teléfono
    }
  }

  function abrir(frac: number) {
    if (fase !== "sobre") return;
    setCorteY(Math.min(0.5, Math.max(0.12, frac)));
    setFase("luz");
    setTrazo([]);
    playCorte();
    vibrar([25, 40, 25]);
    const susp = reduced ? 300 : SUSPENSO_MS[carta.id - 1];
    window.setTimeout(() => {
      setFase("suspenso");
      if (!reduced) playSuspenso(susp);
    }, reduced ? 200 : 700);
    window.setTimeout(() => {
      setFase("revela");
      playRevela(carta.id);
      vibrar(rara ? [60, 40, 120, 40, 200] : [40, 30, 70]);
      onRevelada();
    }, (reduced ? 200 : 700) + susp);
  }

  // ─ Trazo con el dedo: se dibuja la línea y, al soltar, se decide si cuenta como corte ─
  const inicio = useRef<[number, number] | null>(null);
  const rel = (e: React.PointerEvent): [number, number] | null => {
    const r = paquete.current?.getBoundingClientRect();
    return r ? [e.clientX - r.left, e.clientY - r.top] : null;
  };
  function alBajar(e: React.PointerEvent) {
    if (fase !== "sobre") return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const p = rel(e);
    if (!p) return;
    inicio.current = p;
    setFallo(false);
    setTrazo([p]);
  }
  function alMover(e: React.PointerEvent) {
    if (!inicio.current) return;
    const p = rel(e);
    if (p) setTrazo((t) => [...t, p]);
  }
  function alSoltar() {
    const r = paquete.current?.getBoundingClientRect();
    const pts = trazo;
    inicio.current = null;
    if (!r || pts.length < 2) {
      setTrazo([]);
      return;
    }
    const xs = pts.map((p) => p[0]);
    const ancho = Math.max(...xs) - Math.min(...xs);
    const ys = pts.map((p) => p[1]);
    const alto = Math.max(...ys) - Math.min(...ys);
    if (ancho >= r.width * 0.55 && alto <= r.height * 0.3) {
      abrir(ys.reduce((a, b) => a + b, 0) / ys.length / r.height);
    } else {
      setFallo(true);
      setTrazo([]);
    }
  }

  async function compartir() {
    setCompartiendo(true);
    setAviso(null);
    try {
      const blob = await crearImagenCarta(carta);
      const r = await compartirImagen(blob, `carta-${carta.id}.png`, `Saqué la carta de ${carta.nombre} en Salón de la Fama ⚾ ¿Y tú?`);
      if (r === "descargada") setAviso("Imagen guardada en tu teléfono.");
    } catch {
      setAviso("No se pudo crear la imagen.");
    } finally {
      setCompartiendo(false);
    }
  }

  const fondo =
    fase === "revela" && rara
      ? "radial-gradient(circle at 50% 40%, #1a1030 0%, #05070f 70%)"
      : fase === "suspenso" && rara
        ? "radial-gradient(circle at 50% 50%, #0c1424 0%, #05070f 80%)"
        : `radial-gradient(circle at 50% 42%, ${fase === "sobre" ? "#27406b" : carta.color2} 0%, #0b1730 75%)`;

  return createPortal(
    <div
      ref={dialogo}
      role="dialog"
      aria-modal="true"
      aria-label="Apertura del sobre sorpresa"
      tabIndex={-1}
      onKeyDown={(e) => e.key === "Escape" && cerrar()}
      className="fixed inset-0 z-[100] flex flex-col items-center overflow-y-auto overflow-x-hidden outline-none"
      style={{ background: fondo, transition: "background 0.8s", paddingTop: "var(--safe-top)", paddingBottom: "var(--safe-bottom)" }}
    >
      {/* Controles */}
      <div className="absolute right-3 top-3 z-20 flex gap-2" style={{ top: "calc(var(--safe-top) + 12px)" }}>
        <button
          type="button"
          aria-pressed={!silencio}
          aria-label={silencio ? "Activar sonido" : "Silenciar"}
          onClick={() => {
            setMuted(!silencio);
            setSilencio(!silencio);
          }}
          className="grid size-11 place-items-center rounded-full border border-cream/30 bg-ink/50 text-[18px] text-cream"
        >
          {silencio ? "🔇" : "🔊"}
        </button>
        {(fase === "sobre" || fase === "revela") && (
          <button type="button" aria-label="Cerrar" onClick={cerrar} className="grid size-11 place-items-center rounded-full border border-cream/30 bg-ink/50 text-[20px] text-cream">
            ✕
          </button>
        )}
      </div>

      {/* Lluvia de estrellas de las cartas raras */}
      {fase === "revela" && rara && !reduced &&
        LLUVIA.map((l, i) => (
          <motion.span
            key={i}
            aria-hidden
            className="pointer-events-none absolute top-0 text-[18px]"
            style={{ left: `${l.left}%`, color: i % 2 ? carta.color : "#fff" }}
            initial={{ y: "-10vh", rotate: 0, opacity: 0 }}
            animate={{ y: "110vh", rotate: l.giro * 6, opacity: [0, 1, 1, 0] }}
            transition={{ duration: l.dur, delay: l.delay, repeat: Infinity, ease: "linear" }}
          >
            {l.forma}
          </motion.span>
        ))}

      {/* Destello al revelar (más fuerte cuanto más rara) */}
      <AnimatePresence>
        {fase === "revela" && !reduced && (
          <motion.div
            key="flash"
            aria-hidden
            className="pointer-events-none absolute inset-0 z-10"
            style={{ background: rara ? "#fff" : carta.color }}
            initial={{ opacity: rara ? 0.95 : 0.5 }}
            animate={{ opacity: 0 }}
            transition={{ duration: rara ? 0.9 : 0.5 }}
          />
        )}
      </AnimatePresence>

      <div className="relative z-10 my-auto flex flex-col items-center py-14">
        {fase === "sobre" && <p className="mb-4 text-[17px] font-semibold text-cream">Traza una línea para abrir</p>}

        {/* Escenario: sobre, carta asomando o carta revelada */}
        <div className="relative grid place-items-center" style={{ minHeight: fase === "revela" ? 0 : 340 }}>
          {(fase === "sobre" || fase === "luz") && (
            <div
              onPointerDown={alBajar}
              onPointerMove={alMover}
              onPointerUp={alSoltar}
              onPointerCancel={alSoltar}
              className="relative p-6"
              style={{ touchAction: "none" }}
            >
              <div ref={paquete} className="relative">
                {/* Cuerpo del sobre */}
                <motion.div
                  style={{ clipPath: `inset(${fase === "luz" ? corteY * 100 : 0}% 0 0 0)` }}
                  animate={fase === "luz" ? { y: 18, opacity: 0.0 } : { y: 0, opacity: 1 }}
                  transition={{ duration: 0.6, delay: fase === "luz" ? 0.25 : 0 }}
                >
                  <SobreGrafico />
                </motion.div>
                {/* Tira de arriba, que sale volando al cortar */}
                {fase === "luz" && (
                  <motion.div
                    className="absolute inset-0"
                    style={{ clipPath: `inset(0 0 ${100 - corteY * 100}% 0)` }}
                    initial={{ y: 0, rotate: 0, opacity: 1 }}
                    animate={reduced ? { opacity: 0 } : { y: -160, x: 40, rotate: 24, opacity: 0 }}
                    transition={{ duration: 0.7, ease: "easeIn" }}
                  >
                    <SobreGrafico />
                  </motion.div>
                )}
                {/* Trazo luminoso del dedo */}
                {trazo.length > 1 && (
                  <svg aria-hidden className="pointer-events-none absolute -inset-6 h-[calc(100%+48px)] w-[calc(100%+48px)] overflow-visible">
                    <polyline
                      transform="translate(24 24)"
                      points={trazo.map((p) => p.join(",")).join(" ")}
                      fill="none"
                      stroke="#fff"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ filter: "drop-shadow(0 0 6px #ffe9a8) drop-shadow(0 0 14px #ffd36b)" }}
                    />
                  </svg>
                )}
                {/* Luz que se escapa por el corte */}
                {fase === "luz" && !reduced && (
                  <motion.div
                    aria-hidden
                    className="pointer-events-none absolute left-1/2 w-[130%] -translate-x-1/2 rounded-full blur-xl"
                    style={{ top: `${corteY * 100}%`, height: 36, background: `linear-gradient(90deg, transparent, ${carta.color}, #fff, ${carta.color}, transparent)` }}
                    initial={{ scaleX: 0.2, opacity: 0 }}
                    animate={{ scaleX: [0.2, 1.3, 1], opacity: [0, 1, 0.7] }}
                    transition={{ duration: 0.7 }}
                  />
                )}
              </div>
            </div>
          )}

          <AnimatePresence mode="wait">
            {fase === "suspenso" && (
              <motion.div
                key="dorso"
                className="w-[200px]"
                initial={{ y: 80, scale: 0.85, opacity: 0.4 }}
                animate={reduced ? { y: 0, scale: 1, opacity: 1 } : { y: [80, -6, 0], scale: [0.85, 1.03, 1 + carta.id * 0.02], opacity: 1 }}
                exit={{ rotateY: 90, transition: { duration: 0.22 } }}
                transition={{ duration: 0.7 }}
                style={{ transformPerspective: 800 }}
              >
                <motion.div
                  animate={reduced ? undefined : { scale: [1, 1.04, 1] }}
                  transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
                >
                  <DorsoCarta carta={carta} />
                </motion.div>
              </motion.div>
            )}
            {fase === "revela" && (
              <motion.div
                key="cara"
                className="relative"
                initial={reduced ? { opacity: 0 } : { rotateY: -90, scale: 0.9 }}
                animate={reduced ? { opacity: 1 } : { rotateY: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 140, damping: 14 }}
                style={{ transformPerspective: 900 }}
              >
                {/* Chispas */}
                {!reduced &&
                  CHISPAS.slice(0, rara ? 28 : carta.id === 3 ? 14 : 0).map((c, i) => (
                    <motion.span
                      key={i}
                      aria-hidden
                      className="pointer-events-none absolute left-1/2 top-1/2 text-[18px]"
                      style={{ color: carta.color }}
                      initial={{ x: 0, y: 0, opacity: 1, scale: 0.4 }}
                      animate={{ x: Math.cos(c.a) * c.r * 1.7, y: Math.sin(c.a) * c.r * 1.9, opacity: 0, scale: 1.4 }}
                      transition={{ duration: 1.3, delay: 0.1, ease: "easeOut" }}
                    >
                      ✦
                    </motion.span>
                  ))}
                <CartaInclinable carta={carta} escala={rara ? 1.3 : 1.15} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {fase === "sobre" && (
          <>
            <p role="status" className="mt-2 min-h-[22px] text-[14px] text-gold-bright">
              {fallo ? "Traza la línea de lado a lado sobre el sobre." : ""}
            </p>
            <button type="button" onClick={() => abrir(0.22)} className="mt-1 min-h-11 rounded-xl border-2 border-gold-bright/60 px-5 text-[15px] font-semibold uppercase tracking-wider text-gold-bright">
              Abrir con un toque
            </button>
          </>
        )}

        {fase === "revela" && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduced ? 0 : 0.9 }} className="mt-5 flex w-[min(86vw,320px)] flex-col items-center text-center">
            <p className="t-marquee text-[22px] text-gold-bright">¡Ganaste {carta.porcentaje}% de bono!</p>
            <p className="mt-1 text-[14px] text-cream-dim">Carta {carta.etiqueta} · {carta.nombre}</p>
            <button type="button" onClick={onCerrar} className="t-marquee mt-4 min-h-12 w-full rounded-xl bg-gold-bright text-[16px] text-ink shadow">
              Guardar en mi estuche
            </button>
            <button type="button" onClick={compartir} disabled={compartiendo} className="mt-2 min-h-11 w-full rounded-xl border-2 border-gold-bright/60 text-[15px] font-semibold uppercase tracking-wider text-gold-bright disabled:opacity-60">
              {compartiendo ? "Preparando…" : "Compartir carta"}
            </button>
            {aviso && <p role="status" className="mt-2 text-[13px] text-cream-dim">{aviso}</p>}
            {serie && <p className="mt-2 text-[12px] text-cream-dim">ID de premio: {serie}</p>}
          </motion.div>
        )}
      </div>
    </div>,
    document.body,
  );
}
