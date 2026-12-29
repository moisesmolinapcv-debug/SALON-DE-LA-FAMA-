"use client";

import { useState } from "react";
import { dailyKey } from "@/lib/daily";
import { useStored } from "@/lib/daily-store";
import { compartirImagen, crearImagenResultado, type DatosImagen } from "@/lib/imagen";
import { CLAVE_RETO, crearEnlaceReto, leerRetoGuardado, veredictoReto } from "@/lib/reto";

/** Línea que compara tu resultado con el reto de un amigo, si aceptaste uno de hoy para este modo. */
export function RetoBanner({ modeId, runs }: { modeId: string; runs: number }) {
  const guardado = leerRetoGuardado(useStored(CLAVE_RETO));
  if (!guardado || guardado.m !== modeId || guardado.d !== dailyKey()) return null;
  return (
    <p className="mt-3 max-w-[300px] rounded-xl border border-gold/50 bg-navy-800/80 px-4 py-2.5 text-center text-[14px] font-semibold text-cream" role="status">
      {veredictoReto(guardado.c, runs)}
    </p>
  );
}

/** Botones de compartir comunes a todas las cartas de resultado. */
export function AccionesResultado({
  modeId,
  modeTitle,
  modo,
  texto,
  imagen,
  runs,
}: {
  modeId: string;
  modeTitle: string;
  modo: "diario" | "libre";
  texto: string; // resultado con emojis, sin respuestas
  imagen: DatosImagen;
  runs: number;
}) {
  const [copiado, setCopiado] = useState(false);
  const [aviso, setAviso] = useState("");

  async function whatsapp() {
    const completo = `${texto}\n${window.location.origin}`;
    if (navigator.share) {
      try {
        await navigator.share({ text: completo });
      } catch {
        // el usuario canceló
      }
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(completo)}`, "_blank", "noopener");
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  async function verImagen() {
    setAviso("");
    try {
      const blob = await crearImagenResultado(imagen);
      const r = await compartirImagen(blob, `salon-de-la-fama-${modeId}.png`, texto);
      if (r === "descargada") setAviso("Imagen guardada en tu teléfono.");
    } catch {
      setAviso("No se pudo crear la imagen. Prueba con el texto.");
    }
  }

  async function retar() {
    const enlace = crearEnlaceReto(window.location.origin, { m: modeId, d: dailyKey(), c: runs });
    const mensaje = `⚾ Te reto a superar mis ${runs} carreras en ${modeTitle}, Salón de la Fama.\n${enlace}`;
    if (navigator.share) {
      try {
        await navigator.share({ text: mensaje });
      } catch {
        // el usuario canceló
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(mensaje);
      setAviso("Enlace del reto copiado. Pégalo en tu chat.");
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(mensaje)}`, "_blank", "noopener");
    }
  }

  return (
    <>
      <button onClick={whatsapp} className="t-marquee min-h-14 rounded-xl bg-gold-bright text-[17px] text-ink shadow-lg">
        Compartir por WhatsApp
      </button>
      <button onClick={verImagen} className="min-h-12 rounded-xl border-2 border-gold-bright/60 text-[16px] font-semibold uppercase tracking-wider text-gold-bright">
        Compartir imagen
      </button>
      {modo === "diario" && (
        <button onClick={retar} className="min-h-12 rounded-xl border-2 border-gold-bright/60 text-[16px] font-semibold uppercase tracking-wider text-gold-bright">
          Retar a un amigo
        </button>
      )}
      <button onClick={copiar} className="min-h-12 rounded-xl border-2 border-cream/25 text-[16px] font-semibold uppercase tracking-wider text-cream">
        {copiado ? "¡Copiado!" : "Copiar resultado"}
      </button>
      {aviso && (
        <p className="text-center text-[14px] font-semibold text-cream-dim" role="status">
          {aviso}
        </p>
      )}
    </>
  );
}
