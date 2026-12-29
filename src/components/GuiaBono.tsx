"use client";

import { useState, useSyncExternalStore } from "react";
import { saveDaily, useStored } from "@/lib/daily-store";
import { URL_ACTIVAR_CODIGO, URL_ACTIVAR_CODIGO_MOVIL } from "@/lib/premio";
import { ParleySticker } from "@/components/ParleySticker";
import { VideoComoUsarlo } from "@/components/VideoComoUsarlo";

const noop = () => () => {};

/** El caso elegido se recuerda en este teléfono: la próxima vez los pasos salen directo. */
const CLAVE_CASO = "sdlf:caso-bono";
type Caso = "activo" | "nuevo";

/** Copia al portapapeles; si el navegador no lo permite, usa la copia clásica con selección. */
export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = texto;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function Paso({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-left text-[16px] leading-snug text-cream">
      <span className="t-marquee grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gold-bright text-[13px] text-ink">{n}</span>
      <span className="pt-0.5">{children}</span>
    </li>
  );
}

/**
 * Cómo usar el bono (PLAN v1.39, opción A de Victor): código con botón de copiar, «Elige tu caso», interruptor
 * «Ya juego / Soy nuevo», placa «Pasos» con 3 pasos del caso elegido y la regla de oro destacada.
 */
/** El código del bono con su botón de copiar: lo usan la guía completa y el premio plegado. */
export function CodigoCopiable({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState<"si" | "no" | null>(null);

  const alCopiar = async () => {
    const ok = await copiar(codigo);
    setCopiado(ok ? "si" : "no");
    setTimeout(() => setCopiado(null), 2500);
  };

  return (
    <>
      <div className="flex items-center justify-center gap-2">
        <span className="t-stat select-all rounded bg-ink/60 px-3 py-1 text-[20px] font-bold tracking-widest text-gold-bright">{codigo}</span>
        <button
          type="button"
          onClick={alCopiar}
          aria-label="Copiar código"
          className="t-stat flex min-h-10 items-center gap-1.5 rounded-lg border-2 border-gold-bright/60 px-3 text-[14px] font-bold uppercase tracking-wider text-gold-bright"
        >
          {copiado === "si" ? (
            <>✓ Copiado</>
          ) : (
            <>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
                <rect x="9" y="9" width="12" height="12" rx="2" />
                <path d="M5 15V5a2 2 0 0 1 2-2h10" />
              </svg>
              Copiar
            </>
          )}
        </button>
      </div>
      <p className="mt-1 h-4 text-[12px] text-cream-dim" aria-live="polite">
        {copiado === "no" ? "No se pudo copiar: mantén presionado el código para copiarlo." : ""}
      </p>
    </>
  );
}

export function GuiaBono({ codigo, porcentaje }: { codigo: string; porcentaje: number }) {
  const movil = useSyncExternalStore(noop, () => /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent), () => false);
  const urlActivar = movil ? URL_ACTIVAR_CODIGO_MOVIL : URL_ACTIVAR_CODIGO;
  const guardado = useStored(CLAVE_CASO);
  const caso: Caso | null = guardado === '"activo"' ? "activo" : guardado === '"nuevo"' ? "nuevo" : null;

  const opcion = (valor: Caso, contenido: React.ReactNode) => (
    <button
      type="button"
      role="radio"
      aria-checked={caso === valor}
      onClick={() => saveDaily(CLAVE_CASO, valor)}
      className={`min-h-11 flex-1 whitespace-nowrap rounded-full px-1 text-[14px] font-bold transition-colors ${caso === valor ? "bg-gold-bright text-ink" : "text-cream-dim"}`}
    >
      {contenido}
    </button>
  );

  return (
    <div className="mt-4">
      <CodigoCopiable codigo={codigo} />

      {/* Elige tu caso: se mueve solo mientras no se haya elegido */}
      <p className={`t-plaque mt-2 flex items-center justify-center gap-2 text-[15px] font-extrabold text-flag-yellow ${caso ? "" : "elige-caso"}`}>
        <span aria-hidden className={caso ? "" : "motion-safe:animate-bounce"}>▼</span>
        Elige tu caso
        <span aria-hidden className={caso ? "" : "motion-safe:animate-bounce"}>▼</span>
      </p>
      <div role="radiogroup" aria-label="Elige tu caso" className="mt-2 flex rounded-full bg-navy-950/70 p-1">
        {opcion("activo", <>Ya juego en <ParleySticker className="!h-[1.25em]" /></>)}
        {opcion("nuevo", <>Soy nuevo</>)}
      </div>

      {caso && (
        <>
          <p className="plaque t-plaque plaque-engraved mx-auto mt-4 w-fit px-5 py-1 text-[13px] font-extrabold">Pasos</p>
          <ol className="mt-3 flex flex-col gap-3">
            {caso === "activo" ? (
              <>
                <Paso n={1}><b>Activa tu código</b> en <ParleySticker /></Paso>
                <Paso n={2}><b>Haz tu abono</b> como siempre</Paso>
                <Paso n={3}>Recibes <b className="text-gold-bright">{porcentaje}% extra</b> en ese abono</Paso>
              </>
            ) : (
              <>
                <Paso n={1}><b>Haz tu primer abono</b>: ya trae <b className="text-gold-bright">100%</b> de bono, sin código</Paso>
                <Paso n={2}>Antes del segundo abono, <b>activa tu código</b></Paso>
                <Paso n={3}>Haz tu segundo abono y recibes <b className="text-gold-bright">{porcentaje}% extra</b></Paso>
              </>
            )}
          </ol>
        </>
      )}

      {/* Regla de oro en una sola línea (Victor): la letra se ajusta al ancho del aviso */}
      <div className="@container mt-4 rounded-xl border-2 border-dashed border-flag-yellow px-2 py-2">
        <p className="whitespace-nowrap text-[min(5.6cqi,17px)] font-bold tracking-tight text-flag-yellow">⚠ Primero activa el código, después haz el abono</p>
      </div>

      <a href={urlActivar} onClick={() => void copiar(codigo)} target="_blank" rel="noopener noreferrer" className="t-marquee mt-3 grid min-h-12 place-items-center rounded-xl bg-gold-bright text-[16px] text-ink shadow">
        Activar mi código
      </a>
      <VideoComoUsarlo />
    </div>
  );
}
