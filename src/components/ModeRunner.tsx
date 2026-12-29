"use client";

import { useState, type ReactNode } from "react";
import { ShareCard, type ModeResult } from "@/components/ShareCard";
import { useCuenta } from "@/components/SyncCuenta";
import { dailyKey } from "@/lib/daily";
import { leerJson, saveDaily, useMounted, useStored } from "@/lib/daily-store";
import { completarReto } from "@/lib/progreso";
import { tarjetaSimple } from "@/lib/retos-nube";
import { hayServidor } from "@/lib/supabase";

type Hijo = (p: { seed: string; finish: (r: ModeResult) => void }) => ReactNode;

/**
 * Corre un modo en reto del día: una sola vez por día, guardado en el dispositivo.
 * La fecha y el azar solo existen en el navegador.
 */
export function ModeRunner({ modeId, modeTitle, children }: { modeId: string; modeTitle: string; children: Hijo }) {
  const mounted = useMounted();
  const cuenta = useCuenta();
  // Con cuenta, primero se mira si hoy ya se jugó este reto en otro dispositivo (ver traerResultadosDeHoy)
  if (!mounted || (hayServidor && cuenta.id && !cuenta.retosListos)) return <Curtain />;
  return (
    <Inner modeId={modeId} modeTitle={modeTitle}>
      {children}
    </Inner>
  );
}

function Inner({ modeId, modeTitle, children }: { modeId: string; modeTitle: string; children: Hijo }) {
  const [day] = useState(() => dailyKey());
  const claveDia = `sdlf:${modeId}:${day}`;
  const guardado = useStored(claveDia);
  // Se fija al entrar, para no saltar del juego al aviso al terminar
  const [yaJugado] = useState(() => guardado !== null);
  const [result, setResult] = useState<ModeResult | null>(null);
  const [inicio] = useState(() => Date.now());

  const previo = yaJugado ? leerJson<ModeResult & { sinDetalle?: boolean }>(guardado) : null;
  // Resultado de la nube sin resumen de la carta: se muestra una tarjeta simple con las carreras
  if (previo?.sinDetalle) return <ShareCard modeId={modeId} modeTitle={modeTitle} result={tarjetaSimple(previo.runs)} modo="diario" />;
  if (previo) return <ShareCard modeId={modeId} modeTitle={modeTitle} result={previo} modo="diario" />;
  if (result) return <ShareCard modeId={modeId} modeTitle={modeTitle} result={result} modo="diario" />;
  return (
    <div key={day}>
      {children({
        seed: `${modeId}:${day}`,
        finish: (r) => {
          const ahora = marcaDeTiempo();
          const con = { ...r, at: ahora, segundos: Math.max(1, Math.round((ahora - inicio) / 1000)) };
          saveDaily(claveDia, con);
          completarReto(modeId, day);
          setResult(con);
        },
      })}
    </div>
  );
}

/** Momento actual en ms; aparte para usarlo solo desde eventos, nunca al dibujar. */
const marcaDeTiempo = () => Date.now();

function Curtain() {
  return (
    <div className="grid min-h-[100dvh] place-items-center" role="status">
      <p className="t-marquee text-xl text-gold-bright">Abriendo el estadio…</p>
    </div>
  );
}
