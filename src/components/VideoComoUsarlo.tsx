"use client";

import { useRef, useState } from "react";
import { VIDEO_COMO_USARLO } from "@/lib/premio";

/**
 * Botón «Cómo usarlo»: abre el video dentro de la app, en una ventana sobre la pantalla (PLAN v1.39).
 * El reproductor se carga solo al abrirla y se quita al cerrarla, así no gasta datos ni sigue sonando.
 */
export function VideoComoUsarlo() {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [listo, setListo] = useState(false);

  const abrir = () => {
    setListo(false);
    setAbierto(true);
    dialogo.current?.showModal();
  };
  const cerrar = () => dialogo.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        aria-haspopup="dialog"
        className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-gold-bright/60 text-[15px] font-semibold uppercase tracking-wider text-gold-bright"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M10 8.2v7.6l6-3.8z" fill="currentColor" />
        </svg>
        Cómo usarlo
      </button>
      <dialog
        ref={dialogo}
        aria-label="Video: cómo usar tu bono"
        data-sin-deslizar
        onClose={() => setAbierto(false)}
        onClick={(e) => e.target === dialogo.current && cerrar()}
        className="video-bono m-auto overflow-visible bg-transparent p-0 backdrop:bg-navy-950/85"
      >
        <div className="flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={cerrar}
            autoFocus
            aria-label="Cerrar el video"
            className="grid h-10 w-10 place-items-center rounded-full border-2 border-gold-bright/60 bg-navy-950/80 text-[22px] leading-none text-gold-bright"
          >
            ×
          </button>
          {/* Marco vertical 9:16 que cabe en cualquier pantalla: lo limita el alto en el teléfono y el ancho en la PC */}
          <div
            className="relative aspect-[9/16] w-[min(88vw,calc((100dvh-7rem)*9/16),420px)] overflow-hidden rounded-2xl bg-navy-950 bg-cover bg-center shadow-[0_0_0_2px_var(--color-gold-deep),0_12px_40px_rgba(0,0,0,0.6)]"
            style={{ backgroundImage: `url(${VIDEO_COMO_USARLO.portada})` }}
          >
            {abierto && (
              <iframe
                src={VIDEO_COMO_USARLO.reproductor}
                title="Cómo usar tu bono"
                onLoad={() => setListo(true)}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className={`absolute inset-0 h-full w-full border-0 transition-opacity duration-300 ${listo ? "opacity-100" : "opacity-0"}`}
              />
            )}
            {!listo && (
              <p className="absolute inset-x-0 bottom-4 text-center text-[14px] font-semibold text-cream" aria-live="polite">
                Cargando el video…
              </p>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
