"use client";

import { useSyncExternalStore } from "react";
import { ParleySticker } from "@/components/ParleySticker";
import { saveDaily, useStored } from "@/lib/daily-store";
import { URL_DESCARGA_APP } from "@/lib/premio";

const CLAVE_CERRADA = "sdlf:descarga-cerrada";
const noop = () => () => {};

/** Invitación discreta a bajar la app de Parley: solo en Android, una sola vez en el perfil y se puede cerrar para siempre. */
export function DescargaApp() {
  const android = useSyncExternalStore(noop, () => /Android/i.test(navigator.userAgent), () => false);
  const cerrada = useStored(CLAVE_CERRADA);
  if (!android || cerrada) return null;
  return (
    <div className="vitrine mt-6 flex items-center gap-2 py-2 pl-5 pr-1">
      <a href={URL_DESCARGA_APP} target="_blank" rel="noopener noreferrer" className="flex min-h-12 flex-1 items-center text-[15px] font-semibold text-cream">
        <span>
          Descarga la app de <ParleySticker />
        </span>
      </a>
      <button type="button" onClick={() => saveDaily(CLAVE_CERRADA, 1)} aria-label="Cerrar invitación" className="grid size-11 shrink-0 place-items-center text-xl text-cream-dim">
        ×
      </button>
    </div>
  );
}
