"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { dailyKey } from "@/lib/daily";
import { leerJson, saveDaily, useMounted, useStored } from "@/lib/daily-store";
import { MODES } from "@/lib/modes";
import { CLAVE_RETO, leerReto, veredictoReto } from "@/lib/reto";
import type { ModeResult } from "@/components/ShareCard";

/** Pantalla a la que llega quien abre un reto por enlace. No revela nada de la partida del amigo salvo sus carreras. */
export function RetoEntrada() {
  const params = useSearchParams();
  const mounted = useMounted();
  const reto = leerReto(new URLSearchParams(params.toString()));
  const hoy = mounted ? dailyKey() : "";
  const propio = useStored(reto && mounted ? `sdlf:${reto.m}:${reto.d}` : null);
  const modo = reto ? MODES.find((m) => m.id === reto.m) : undefined;

  if (!mounted) return null;
  if (!reto || !modo) {
    return <Pantalla titulo="Reto no válido" texto="Este enlace está incompleto o dañado. Pídele a tu amigo que lo comparta otra vez." />;
  }
  if (reto.d !== hoy) {
    return <Pantalla titulo="Ese reto ya pasó" texto={`Tu amigo te retó en ${modo.title}, pero el reto de ese día ya cerró. Juega el de hoy y rétalo tú.`} enlace={{ href: `/jugar/${modo.id}`, texto: "Jugar el reto de hoy" }} />;
  }
  if (propio) {
    const mio = leerJson<ModeResult | { runs: number }>(propio);
    return <Pantalla titulo="Ya jugaste este reto" texto={typeof mio?.runs === "number" ? veredictoReto(reto.c, mio.runs) : "Hoy ya jugaste este reto."} enlace={{ href: "/", texto: "Volver a las salas" }} />;
  }
  return (
    <Pantalla
      titulo={`Te retaron en ${modo.title}`}
      texto={`Tu amigo hizo ${reto.c} carreras en el reto de hoy. Juégalo y mira si lo superas.`}
      enlace={{
        href: `/jugar/${modo.id}`,
        texto: "Aceptar el reto",
        alPulsar: () => saveDaily(CLAVE_RETO, reto),
      }}
    />
  );
}

function Pantalla({ titulo, texto, enlace }: { titulo: string; texto: string; enlace?: { href: string; texto: string; alPulsar?: () => void } }) {
  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="t-script text-2xl text-gold-bright">¡Llegó un reto!</p>
      <h1 className="t-marquee t-marquee-shadow text-[28px] text-cream [text-wrap:balance]">{titulo}</h1>
      <p className="text-[16px] text-cream-dim">{texto}</p>
      {enlace && (
        <Link href={enlace.href} onClick={enlace.alPulsar} className="t-marquee mt-2 grid min-h-14 w-full place-items-center rounded-xl bg-gold-bright text-[17px] text-ink">
          {enlace.texto}
        </Link>
      )}
      <Link href="/" className="text-[15px] font-semibold uppercase tracking-wider text-cream-dim">
        Volver a las salas
      </Link>
    </div>
  );
}
