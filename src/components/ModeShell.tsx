"use client";

import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import { isMuted, setMuted } from "@/lib/sound";

const muteListeners = new Set<() => void>();
const subscribeMute = (cb: () => void) => {
  muteListeners.add(cb);
  return () => muteListeners.delete(cb);
};

/** Encabezado común de los modos: volver, título y sonido. */
export function ModeHeader({ title }: { title: string }) {
  const muted = useSyncExternalStore(subscribeMute, isMuted, () => false);
  return (
    <div className="flex items-center justify-between">
      <Link href="/" className="flex min-h-11 items-center gap-1 text-sm font-semibold uppercase tracking-wider text-cream-dim">
        <span aria-hidden>‹</span> Salas
      </Link>
      <p className="t-marquee text-[15px] text-gold-bright">{title}</p>
      <button
        onClick={() => {
          setMuted(!muted);
          muteListeners.forEach((l) => l());
        }}
        className="grid min-h-11 min-w-11 place-items-center text-cream-dim"
        aria-label={muted ? "Activar sonido" : "Silenciar"}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M4 9v6h4l5 4V5L8 9z" />
          {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" />}
        </svg>
      </button>
    </div>
  );
}

/** Marco de pantalla de juego con las zonas seguras del teléfono. */
export function ModeScreen({ children }: { children: ReactNode }) {
  return (
    <div
      className="flex min-h-[100dvh] flex-col px-4"
      style={{ paddingTop: "calc(var(--safe-top) + 10px)", paddingBottom: "calc(var(--safe-bottom) + 24px)" }}
    >
      {children}
    </div>
  );
}

/** Placa de bronce con el enunciado o las pistas. */
export function Plaque({ eyebrow, children }: { eyebrow?: string; children: ReactNode }) {
  return (
    <section className="plaque relative mt-3 px-5 py-5">
      <span className="rivet left-2 top-2" />
      <span className="rivet right-2 top-2" />
      <span className="rivet bottom-2 left-2" />
      <span className="rivet bottom-2 right-2" />
      {eyebrow && <p className="t-plaque plaque-engraved text-center text-[12px] font-extrabold">{eyebrow}</p>}
      {children}
    </section>
  );
}

/** Sala sin contenido publicado todavía (la base crece en lotes semanales). */
export function EmptyBank({ title }: { title: string }) {
  return (
    <ModeScreen>
      <ModeHeader title={title} />
      <Plaque eyebrow="Banco en preparación">
        <p className="t-plaque plaque-engraved mt-2 text-center text-[19px] font-extrabold leading-snug">
          Aún no hay retos verificados para esta sala. Vuelve pronto.
        </p>
      </Plaque>
    </ModeScreen>
  );
}
