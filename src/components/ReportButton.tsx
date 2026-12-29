"use client";

import { useRef, useState } from "react";
import { encolarReporte, MOTIVOS, type Motivo } from "@/lib/reportes";

/** "¿Hay un error? Avísanos": reporte de una pregunta o dato. Ciego hasta F4 (se guarda solo en el teléfono). */
export function ReportButton({ modo, item }: { modo: string; item: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [motivo, setMotivo] = useState<Motivo>("dato-incorrecto");
  const [nota, setNota] = useState("");
  const [sent, setSent] = useState(false);
  const [ref, setRef] = useState<string | null>(null);

  function open() {
    setSent(false);
    setNota("");
    dialog.current?.showModal();
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    setRef(encolarReporte({ modo, item, motivo, nota }));
    setSent(true);
  }

  return (
    <>
      <button type="button" onClick={open} className="mx-auto mt-4 min-h-11 px-3 text-[13px] font-semibold text-cream-dim underline decoration-cream-dim/40 underline-offset-4">
        ¿Hay un error? Avísanos
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`rep-${item}`}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto w-[min(92vw,26rem)] rounded-2xl border-2 border-gold-deep bg-cream p-5 text-ink backdrop:bg-navy-950/70"
      >
        {sent ? (
          <div className="text-center">
            <h2 id={`rep-${item}`} className="t-marquee text-2xl">¡Gracias!</h2>
            <p className="mt-2 text-[16px]">Tu aviso ayuda a mantener el Salón de la Fama al día. Lo revisaremos.</p>
            {ref && <p className="mt-2 text-[14px] text-ink/75">Tu referencia: <span className="t-stat font-bold">{ref}</span></p>}
            <button type="button" onClick={() => dialog.current?.close()} className="t-marquee mt-4 min-h-12 w-full rounded-xl bg-gold-bright text-[16px] shadow">
              Seguir jugando
            </button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <h2 id={`rep-${item}`} className="t-marquee text-2xl">¿Qué pasó?</h2>
            <p className="mt-1 text-[14px] text-ink/75">Los datos pueden contener errores. Si viste uno, cuéntanos.</p>
            <fieldset className="mt-3 grid gap-1">
              <legend className="sr-only">Motivo del reporte</legend>
              {MOTIVOS.map((m) => (
                <label key={m.id} className="flex min-h-11 items-center gap-3 rounded-lg px-1 text-[16px] font-semibold">
                  <input type="radio" name="motivo" value={m.id} checked={motivo === m.id} onChange={() => setMotivo(m.id)} className="h-5 w-5 accent-[#7d6236]" />
                  {m.label}
                </label>
              ))}
            </fieldset>
            <label htmlFor={`nota-${item}`} className="mt-2 block text-[14px] font-semibold">Detalle (opcional)</label>
            <textarea
              id={`nota-${item}`}
              value={nota}
              onChange={(e) => setNota(e.target.value.slice(0, 280))}
              rows={3}
              className="mt-1 w-full rounded-lg border-2 border-ink/30 bg-white/70 p-2 text-[16px]"
            />
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => dialog.current?.close()} className="min-h-12 rounded-xl border-2 border-ink/40 text-[16px] font-bold">
                Cancelar
              </button>
              <button type="submit" className="t-marquee min-h-12 rounded-xl bg-gold-bright text-[16px] shadow">
                Enviar
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
