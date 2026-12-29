// Los 5 modos del lanzamiento (PLAN DE TRABAJO §3.2)
import almanaque from "@/content/almanaque.json";
import masOMenos from "@/content/mas-o-menos.json";
import millonario from "@/content/millonario.json";
import quienEs from "@/content/quien-es.json";
import rosco from "@/content/rosco.json";

export type ModeId = "millonario" | "almanaque" | "quien-es" | "rosco" | "mas-o-menos";

export type Mode = {
  id: ModeId;
  number: number;
  title: string;
  script: string;
  blurb: string;
  band: string; // color de la franja de la carta
  bandText: string;
  playable: boolean; // hay contenido publicado para jugarlo
};

export const MODES: Mode[] = [
  {
    id: "millonario",
    number: 1,
    title: "El Millonario",
    script: "15 escalones a la gloria",
    blurb: "Escalera de 15 preguntas con comodines.",
    band: "var(--gold-bright)",
    bandText: "var(--ink)",
    playable: millonario.length >= 20,
  },
  {
    id: "almanaque",
    number: 2,
    title: "El Almanaque",
    script: "¿Cuándo fue?",
    blurb: "Adivina la fecha de un suceso memorable.",
    band: "var(--flag-red)",
    bandText: "var(--cream)",
    playable: almanaque.length >= 5,
  },
  {
    id: "quien-es",
    number: 3,
    title: "¿Quién es el pelotero?",
    script: "Menos pistas, más gloria",
    blurb: "Pistas que se revelan una a una.",
    band: "var(--flag-blue)",
    bandText: "var(--cream)",
    playable: quienEs.length >= 1,
  },
  {
    id: "rosco",
    number: 4,
    title: "Rosco del Diamante",
    script: "De la A a la Z",
    blurb: "Una respuesta por cada letra, contra el reloj.",
    band: "var(--flag-yellow)",
    bandText: "var(--ink)",
    playable: rosco.length >= 1,
  },
  {
    id: "mas-o-menos",
    number: 5,
    title: "Más o Menos",
    script: "Tres outs",
    blurb: "¿Quién tuvo más? Tienes tres outs.",
    band: "var(--navy-600)",
    bandText: "var(--cream)",
    playable: masOMenos.length >= 2,
  },
];

export function getMode(id: string): Mode | undefined {
  return MODES.find((m) => m.id === id);
}
