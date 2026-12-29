// Las 5 cartas del bono (PLAN v1.13 y v1.42). Al ganar por primera vez en el día se saca un sobre y sale una,
// sorteada en el servidor con inventario y probabilidades oficiales. Aquí solo vive su aspecto.

export type Rareza = "bronce" | "plata" | "oro" | "platino" | "leyenda";

/** Jugador insignia de la LVBP de la carta. Posición, equipos y dato salen solo de hechos verificados de data/. */
export type JugadorCarta = { posicion?: string; equipos?: string; dato?: string; /** Hecho de data/hechos.json (publicado) que respalda el dato. */ hecho?: string };

export type CartaBono = {
  id: 1 | 2 | 3 | 4 | 5;
  porcentaje: number;
  codigo: string;
  /** Peso relativo en el sorteo ponderado del servidor (sincronizado con cartas_bono.peso). */
  peso: number;
  /** Nombre del jugador. */
  nombre: string;
  jugador: JugadorCarta;
  rareza: Rareza;
  etiqueta: string;
  /** Color principal del marco y del resplandor. */
  color: string;
  /** Color secundario para el degradado del marco. */
  color2: string;
};

/**
 * Códigos promocionales oficiales de la Edición Round Robin 2026-27 (stock: 100 por código).
 * Sincronizados exactamente con `supabase/migrations/0013_edicion_round_robin.sql`.
 */
export const CODIGOS_BONO_EDICION: Record<1 | 2 | 3 | 4 | 5, { codigo: string; porcentaje: number; peso: number }> = {
  1: { codigo: "NOVATO", porcentaje: 5, peso: 35 },
  2: { codigo: "PROMESA", porcentaje: 10, peso: 25 },
  3: { codigo: "ESTRELLA", porcentaje: 15, peso: 20 },
  4: { codigo: "MVP", porcentaje: 20, peso: 12 },
  5: { codigo: "LEYENDA", porcentaje: 25, peso: 8 },
};

export const CARTAS_BONO: readonly CartaBono[] = [
  { id: 1, ...CODIGOS_BONO_EDICION[1], nombre: "Alfonso “Chico” Carrasquel", jugador: { posicion: "Campocorto", equipos: "Leones del Caracas", dato: "Cuatro veces All-Star de Grandes Ligas (1951 y 1953-1955)", hecho: "XCH005" }, rareza: "bronce", etiqueta: "Bronce", color: "#c98a56", color2: "#7a4a26" },
  { id: 2, ...CODIGOS_BONO_EDICION[2], nombre: "Baudilio “Bo” Díaz", jugador: { posicion: "Receptor", equipos: "Leones del Caracas", dato: "MVP de la Serie del Caribe 1982, con .412 y dos jonrones", hecho: "XCH021" }, rareza: "plata", etiqueta: "Plata", color: "#d5dbe6", color2: "#7f8aa0" },
  { id: 3, ...CODIGOS_BONO_EDICION[3], nombre: "Robert Pérez", jugador: { equipos: "Cardenales de Lara", dato: "Dos veces Jugador Más Valioso de la LVBP: 1995-96 y 2006-07", hecho: "H0220" }, rareza: "oro", etiqueta: "Oro", color: "#f0cd78", color2: "#a67a24" },
  { id: 4, ...CODIGOS_BONO_EDICION[4], nombre: "David Concepción", jugador: { posicion: "Campocorto", equipos: "Tigres de Aragua", dato: "Ganó cinco Guantes de Oro", hecho: "XCH013" }, rareza: "platino", etiqueta: "Platino", color: "#9fd8ee", color2: "#4a86b8" },
  { id: 5, ...CODIGOS_BONO_EDICION[5], nombre: "Víctor Davalillo", jugador: { posicion: "Jardinero", equipos: "Leones del Caracas y Tigres de Aragua", dato: "Líder histórico de hits de la LVBP: 1.505", hecho: "H0163" }, rareza: "leyenda", etiqueta: "Leyenda", color: "#ff9bd0", color2: "#7b5cff" },
];

export const cartaPorId = (id: number): CartaBono => CARTAS_BONO.find((c) => c.id === id) ?? CARTAS_BONO[0];

/** Sin servidor la carta sale de la fecha, para que se mantenga estable ese día. */
export function cartaDeMuestra(dia: string): CartaBono {
  let h = 0;
  for (const ch of dia) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CARTAS_BONO[h % CARTAS_BONO.length];
}
