"use client";

import { useState } from "react";
import { motion } from "motion/react";
import type { CartaBono } from "@/lib/cartas-bono";
import { saveDaily, useStored } from "@/lib/daily-store";
import { CLAVE_PROGRESO, leerProgreso, marcarSobreAbierto } from "@/lib/progreso";
import { Estuche } from "./CartaArte";
import { CeremoniaSobre } from "./CeremoniaSobre";
import { SobreGrafico } from "./SobreGrafico";
import { useInclinacion } from "./useInclinacion";

/** Clave donde este teléfono recuerda que el sobre de ese día ya se abrió (copia rápida; la cuenta lo guarda en el progreso). */
const claveSobre = (dia: string) => `sdlf:sobre:${dia}`;
/** El sobre se abrió en esta visita: el premio se muestra desplegado. Si se abrió antes, al volver sale plegado. */
const visita = { revelado: false };
export const reveladoEnEstaVisita = () => visita.revelado;

export function useSobreAbierto(dia: string): boolean {
  const local = useStored(claveSobre(dia)) !== null;
  const progreso = leerProgreso(useStored(CLAVE_PROGRESO));
  return local || (progreso.hoy.dia === dia && progreso.hoy.sobre);
}

/**
 * En el lobby: el sobre cerrado (se abre en una escena a pantalla completa) o, ya abierto, la carta del día
 * guardada en su estuche coleccionable hasta la medianoche.
 */
export function SobreBono({ dia, carta, serie }: { dia: string; carta: CartaBono; serie: string | null }) {
  const abierto = useSobreAbierto(dia);
  const [abriendo, setAbriendo] = useState(false);

  return (
    <div className="mt-3 flex flex-col items-center">
      {abierto ? (
        <Estuche carta={carta} serie={serie} />
      ) : (
        <>
          <SobreCerrado />
          <button type="button" onClick={() => setAbriendo(true)} className="t-marquee mt-4 min-h-12 w-full max-w-[260px] rounded-xl bg-gold-bright text-[16px] text-ink shadow">
            Abrir sobre
          </button>
        </>
      )}
      {abriendo && (
        <CeremoniaSobre
          carta={carta}
          serie={serie}
          onRevelada={() => {
            visita.revelado = true;
          }}
          onCerrar={() => {
            setAbriendo(false);
            saveDaily(claveSobre(dia), 1);
            marcarSobreAbierto(dia);
          }}
        />
      )}
    </div>
  );
}

/** El sobre sellado: flota y se inclina. Vive aparte para que la inclinación solo exista mientras el sobre está cerrado. */
function SobreCerrado() {
  const { ref, rotateX, rotateY, holoX, eventos, reduced } = useInclinacion();
  return (
    <motion.div
      ref={ref}
      {...eventos}
      initial={{ opacity: 0, y: 20 }}
      animate={reduced ? { opacity: 1, y: 0 } : { opacity: 1, y: [0, -6, 0] }}
      transition={reduced ? { duration: 0.2 } : { opacity: { duration: 0.3 }, y: { duration: 3.2, repeat: Infinity, ease: "easeInOut" } }}
      style={{ rotateX, rotateY, transformPerspective: 700, touchAction: "pan-y" }}
    >
      <SobreGrafico holoX={holoX} />
    </motion.div>
  );
}
