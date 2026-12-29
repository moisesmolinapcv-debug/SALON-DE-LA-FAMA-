import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CollectibleCard } from "@/components/CollectibleCard";
import { StarRule } from "@/components/StarRule";
import { Lifeline, ScoreTile } from "@/app/jugar/millonario/MillonarioGame";
import { MODES } from "@/lib/modes";

export const metadata: Metadata = { title: "Sistema de diseño · Salón de la Fama" };

// Hoja del sistema de diseño "El museo vivo" para aprobación (PLAN DE TRABAJO §5.6).

const COLORS = [
  { name: "Azul marino profundo", hex: "#0E1B31", use: "Fondo de la app", ink: false },
  { name: "Azul marino principal", hex: "#13233E", use: "Cartas, barra del navegador", ink: false },
  { name: "Azul marino secundario", hex: "#1F2E4A", use: "Vitrinas y superficies", ink: false },
  { name: "Crema de pergamino", hex: "#F3E9CB", use: "Texto, boletos y marcos de carta", ink: true },
  { name: "Dorado envejecido", hex: "#B08D57", use: "Filetes, estrellas y bordes", ink: true },
  { name: "Dorado brillante", hex: "#D8B778", use: "Acentos y botón principal", ink: true },
  { name: "Amarillo bandera", hex: "#F6C445", use: "Escalón actual y foco", ink: true },
  { name: "Azul bandera", hex: "#2F5BB7", use: "Franja de carta", ink: false },
  { name: "Rojo bandera", hex: "#D0393C", use: "Franja de carta", ink: false },
  { name: "Hit", hex: "#7FCF8A", use: "Respuesta correcta", ink: true },
  { name: "Strike", hex: "#FF7A66", use: "Respuesta incorrecta y outs", ink: true },
];

const FONTS = [
  { cls: "t-marquee", name: "Ultra", use: "Titulares y marquesinas de carta", sample: "Salón de la Fama" },
  { cls: "t-plaque font-extrabold", name: "Cinzel", use: "Placas de museo y preguntas", sample: "Escalón 7 · 200 carreras" },
  { cls: "t-script", name: "Yellowtail", use: "Firmas y lemas de las cartas", sample: "15 escalones a la gloria" },
  { cls: "t-stat font-semibold", name: "Barlow Condensed", use: "Estadísticas, números y lectura", sample: "0350 carreras · 3 outs" },
];

// Hoja interna de diseño: solo existe en desarrollo; en producción responde "no existe"
export default function SistemaPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="mx-auto w-full max-w-md px-4 pb-16" style={{ paddingTop: "calc(var(--safe-top) + 16px)" }}>
      <Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold uppercase tracking-wider text-cream-dim">
        ‹ Salas
      </Link>
      <h1 className="t-marquee t-marquee-shadow mt-3 text-[30px] text-cream">Sistema de diseño</h1>
      <p className="t-script text-2xl text-gold-bright">El museo vivo</p>

      <section className="mt-8" aria-labelledby="paleta">
        <StarRule label="Paleta" />
        <h2 id="paleta" className="sr-only">Paleta</h2>
        <ul className="mt-4 grid gap-2">
          {COLORS.map((c) => (
            <li key={c.hex} className="vitrine flex items-center gap-3 p-2">
              <span className="h-12 w-12 shrink-0 rounded-lg border border-cream/20" style={{ background: c.hex }} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-cream">{c.name}</p>
                <p className="text-sm text-cream-dim">{c.use}</p>
              </div>
              <code className="t-stat text-sm text-gold-bright">{c.hex}</code>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="tipos">
        <StarRule label="Tipografía" />
        <h2 id="tipos" className="sr-only">Tipografía</h2>
        <ul className="mt-4 grid gap-3">
          {FONTS.map((f) => (
            <li key={f.name} className="vitrine p-4">
              <p className={`${f.cls} text-[26px] leading-tight text-cream`}>{f.sample}</p>
              <p className="mt-2 text-sm text-cream-dim">
                <span className="font-bold text-gold-bright">{f.name}</span> · {f.use}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="componentes">
        <StarRule label="Componentes" />
        <h2 id="componentes" className="sr-only">Componentes</h2>

        <h3 className="t-plaque mt-5 text-sm font-extrabold text-gold-bright">Carta coleccionable</h3>
        <div className="mt-3 grid grid-cols-2 gap-4">
          <CollectibleCard mode={MODES[0]} index={0} />
          <CollectibleCard mode={MODES[2]} index={1} />
        </div>

        <h3 className="t-plaque mt-8 text-sm font-extrabold text-gold-bright">Placa de bronce</h3>
        <div className="plaque relative mt-3 px-5 py-5 text-center">
          <span className="rivet left-2 top-2" />
          <span className="rivet right-2 top-2" />
          <span className="rivet bottom-2 left-2" />
          <span className="rivet bottom-2 right-2" />
          <p className="t-plaque plaque-engraved text-[19px] font-extrabold">Aquí va cada pregunta</p>
        </div>

        <h3 className="t-plaque mt-8 text-sm font-extrabold text-gold-bright">Boleto de taquilla</h3>
        <div className="ticket mt-3 flex min-h-14 items-stretch">
          <span className="ticket-stub t-marquee grid w-12 shrink-0 place-items-center text-lg text-gold-deep">A</span>
          <span className="flex flex-1 items-center px-4 text-[18px] font-semibold">Opción de respuesta</span>
        </div>

        <h3 className="t-plaque mt-8 text-sm font-extrabold text-gold-bright">Marcador manual y comodines</h3>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <ScoreTile label="Escalón" value="07/15" />
          <ScoreTile label="Carreras" value="0200" />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Lifeline label="50/50" sub="Quita 2" used={false} locked={false} />
          <Lifeline label="Tribuna" sub="Pregúntale" used={false} locked={true} />
          <Lifeline label="Cambio" sub="de lanzador" used={true} locked={false} />
        </div>

        <h3 className="t-plaque mt-8 text-sm font-extrabold text-gold-bright">Sellos de jugada</h3>
        <div className="mt-4 flex justify-around">
          <span className="t-marquee -rotate-10 rounded-xl border-[5px] border-hit bg-navy-950/85 px-4 py-1 text-3xl text-hit">¡Hit!</span>
          <span className="t-marquee -rotate-10 rounded-xl border-[5px] border-strike bg-navy-950/85 px-4 py-1 text-3xl text-strike">¡Strike!</span>
        </div>
      </section>
    </main>
  );
}
