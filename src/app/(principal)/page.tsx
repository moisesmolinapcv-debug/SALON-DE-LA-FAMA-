import Image from "next/image";
import Link from "next/link";
import { Pantalla } from "@/components/Pantalla";
import { CollectibleCard } from "@/components/CollectibleCard";
import { TiltProvider } from "@/components/TiltProvider";
import { Countdown, DailyLabel } from "@/components/Countdown";
import { RachaBadge } from "@/components/RachaBadge";
import { PremioDelDia } from "@/components/PremioBanner";
import { SelloParley } from "@/components/SelloParley";
import { StarRule } from "@/components/StarRule";
import { TablaPosiciones } from "@/components/TablaPosiciones";
import { BarraMarcadores } from "@/components/BarraMarcadores";
import { ParleySticker } from "@/components/ParleySticker";
import { MODES } from "@/lib/modes";

export default function Home() {
  return (
    <>
      <Pantalla
        className="mx-auto w-full max-w-md px-4 pb-28"
        style={{ paddingTop: "calc(var(--safe-top) + 12px)" }}
      >
        {/* Barra superior: logo y racha */}
        <header className="flex items-center justify-between">
          <Image src="/brand/logo.webp" alt="Salón de la Fama" width={48} height={48} loading="eager" className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]" />
          <div className="flex items-center gap-2">
            <RachaBadge />
          </div>
        </header>

        {/* Partidos de la LVBP: marcador de madera */}
        <BarraMarcadores />

        {/* Marquesina */}
        <section className="mt-5 text-center">
          <Image
            src="/brand/titulo.webp"
            alt="Salón de la Fama"
            width={800}
            height={151}
            preload
            sizes="(max-width: 412px) calc(100vw - 32px), 380px"
            className="mx-auto w-full max-w-[380px]"
          />
          <p className="mt-2.5 flex justify-center">
            <span className="t-plaque inline-flex items-center gap-2 rounded-full border border-gold-bright/55 bg-navy-900/85 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-gold-bright shadow-[0_4px_14px_rgba(0,0,0,0.4)]">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-gold-bright" />
              Edición Round Robin
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-gold-bright" />
            </span>
          </p>
          <p className="t-plaque mt-2 text-[12px] font-extrabold text-cream-dim">La trivia de la pelota venezolana</p>
          <p className="mt-1 text-[14px] text-cream-dim">
            Disfruta la LVBP con{" "}
            <a href="https://parley.la" target="_blank" rel="noopener noreferrer">
              <ParleySticker />
            </a>
          </p>
        </section>

        {/* Reto del día: placa de bronce */}
        <section aria-labelledby="reto" className="plaque mt-6 px-5 pb-5 pt-4 text-center">
          <span className="rivet left-2.5 top-2.5" />
          <span className="rivet right-2.5 top-2.5" />
          <span className="rivet bottom-2.5 left-2.5" />
          <span className="rivet bottom-2.5 right-2.5" />
          <p className="t-plaque plaque-engraved text-[12px] font-extrabold">
            <DailyLabel />
          </p>
          <h2 id="reto" className="t-marquee plaque-engraved mt-1 text-[28px]">
            Reto del día
          </h2>
          <p className="t-script plaque-engraved -mt-0.5 text-xl">el mismo para toda la fanaticada</p>
          <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-ink/85 px-3 py-1.5 text-cream">
            <span className="text-[13px] uppercase tracking-widest text-cream-dim">Nuevo reto en</span>
            <span className="text-lg font-bold text-gold-bright">
              <Countdown />
            </span>
          </div>
        </section>

        <PremioDelDia />

        {/* Salas */}
        <section aria-labelledby="salas" className="mt-8">
          <h2 id="salas" className="sr-only">Las salas</h2>
          <StarRule label="Las Salas" />
          <TiltProvider>
            <ul className="mt-5 grid grid-cols-2 gap-4">
              {MODES.map((m, i) => (
                <li key={m.id} className="[&:last-child:nth-child(odd)]:col-span-2 [&:last-child:nth-child(odd)]:mx-auto [&:last-child:nth-child(odd)]:w-[calc(50%-0.5rem)]">
                  <CollectibleCard mode={m} index={i} />
                </li>
              ))}
            </ul>
          </TiltProvider>
        </section>

        <TablaPosiciones />

        <p className="mt-8 text-center text-[13px] text-cream-dim/80">
          Versión de prueba · Los datos pueden contener errores: repórtalos desde cada juego
        </p>
        <p className="mt-2 text-center text-[13px]"><Link href="/reglas" className="text-cream-dim underline">Reglas y premios</Link></p>
        <SelloParley />
      </Pantalla>
    </>
  );
}
