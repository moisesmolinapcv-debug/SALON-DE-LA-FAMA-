"use client";

import Link from "next/link";
import { SelloParley } from "@/components/SelloParley";
import { Pantalla } from "@/components/Pantalla";
import { DescargaApp } from "@/components/DescargaApp";
import { CuentaPanel } from "@/components/CuentaPanel";
import { hayServidor } from "@/lib/supabase";
import { dailyKey } from "@/lib/daily";
import { useMounted, useStored } from "@/lib/daily-store";
import { CLAVE_PROGRESO, MAX_PROTECTORES, MODOS_DEL_DIA, leerProgreso, rachaVigente, retosHoy } from "@/lib/progreso";

export function PerfilVista() {
  const mounted = useMounted();
  const p = leerProgreso(useStored(CLAVE_PROGRESO));
  const hoy = mounted ? dailyKey() : "";
  const r = rachaVigente(p, hoy || "1970-01-01");
  const hechos = hoy ? retosHoy(p, hoy) : 0;

  return (
    <>
      <Pantalla className="mx-auto w-full max-w-md px-4 pb-28" style={{ paddingTop: "calc(var(--safe-top) + 16px)" }}>
        <header className="text-center">
          <p className="t-script text-2xl text-gold-bright">tu temporada</p>
          <h1 className="t-marquee t-marquee-shadow text-[30px] text-cream">Tu perfil</h1>
        </header>

        <dl className="mt-6 grid grid-cols-2 gap-3 text-center">
          <div className="score-tile py-3">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">Hits seguidos</dt>
            <dd className="t-stat text-[34px] font-bold leading-tight text-gold-bright">{r.dias}</dd>
          </div>
          <div className="score-tile py-3">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">Mejor racha</dt>
            <dd className="t-stat text-[34px] font-bold leading-tight text-cream">{p.mejor}</dd>
          </div>
          <div className="score-tile py-3">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">Protectores</dt>
            <dd className="t-stat text-[34px] font-bold leading-tight text-cream">
              {p.protectores}/{MAX_PROTECTORES}
            </dd>
          </div>
          <div className="score-tile py-3">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-dim">Retos de hoy</dt>
            <dd className="t-stat text-[34px] font-bold leading-tight text-cream">
              {hechos}/{MODOS_DEL_DIA.length}
            </dd>
          </div>
        </dl>

        <p className="mt-4 text-center text-[14px] text-cream-dim" role="status">
          {r.dias === 0
            ? "Termina un reto del día para empezar tu racha."
            : r.protegida
              ? "Pasaste días sin jugar: un protector cubrirá la racha cuando juegues."
              : r.enPeligro
                ? "Juega un reto hoy para no perder la racha."
                : "Racha al día. ¡Sigue así!"}
        </p>
        <p className="mt-2 text-center text-[13px] text-cream-dim/80">Completa los 5 retos de un día para ganar un protector de racha (máximo {MAX_PROTECTORES}).</p>

        <Link href="/coleccion" className="t-marquee mt-6 grid min-h-14 place-items-center rounded-xl bg-gold-bright text-[17px] text-ink">
          Ver mi colección ({p.placas.length})
        </Link>
        <DescargaApp />
        <CuentaPanel />
        {!hayServidor && <p className="mt-6 text-center text-[13px] text-cream-dim/80">Tu progreso vive en este teléfono. La cuenta para guardarlo y entrar al ranking llega pronto.</p>}
        <SelloParley />
      </Pantalla>
    </>
  );
}
