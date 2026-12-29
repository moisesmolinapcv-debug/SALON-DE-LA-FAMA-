"use client";

import Image from "next/image";
import { useState } from "react";
import { ParleySticker } from "@/components/ParleySticker";

/** Firma discreta de la empresa detrás del proyecto: casi invisible, y al tocarla cuenta quién la hace. */
export function SelloParley() {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="mt-8 flex flex-col items-center">
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        aria-label="Acerca de Salón de la Fama"
        className="flex min-h-11 items-center justify-center px-6 opacity-90 transition-opacity hover:opacity-100 focus-visible:opacity-100"
      >
        <Image src="/brand/parley.webp" alt="Powered by Parley.la" width={720} height={366} className="h-auto w-[132px] drop-shadow-[0_0_10px_rgba(216,183,120,0.55)]" />
      </button>
      {abierto && (
        <p className="mt-1 max-w-[290px] text-center text-[13px] leading-snug text-cream-dim">
          Salón de la Fama es un proyecto de{" "}
          <a href="https://parley.la" target="_blank" rel="noopener noreferrer" className="font-semibold text-gold">
            <ParleySticker />
          </a>
          , hecho con cariño para la fanaticada del béisbol venezolano.
        </p>
      )}
    </div>
  );
}
