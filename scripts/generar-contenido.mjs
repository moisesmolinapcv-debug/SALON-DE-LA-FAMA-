// Genera el contenido que usa la app (src/content/*.json) a partir de data/*.json.
// Solo pasa lo que está en estado "publicado" (PLAN DE TRABAJO §7.2).
// Uso: node scripts/generar-contenido.mjs (corre solo antes de dev, build y test)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const leer = (ruta) => JSON.parse(readFileSync(new URL(ruta, import.meta.url), "utf8"));
const salida = new URL("../src/content/", import.meta.url);
mkdirSync(salida, { recursive: true });
const escribir = (nombre, datos) => {
  writeFileSync(new URL(nombre, salida), JSON.stringify(datos) + "\n");
  console.log(`Contenido: ${nombre} → ${datos.length}`);
};
// CONTENIDO_ESTADOS solo se usa en desarrollo local para probar pantallas con datos aún no publicados
const ESTADOS = (process.env.CONTENIDO_ESTADOS ?? "publicado").split(",");
const publicados = (ruta) => (existsSync(new URL(ruta, import.meta.url)) ? leer(ruta).filter((x) => ESTADOS.includes(x.estado)) : []);

// El Millonario: preguntas publicadas
const preguntas = leer("../data/preguntas.json").filter((p) => p.estado === "publicado");
const tema = new Map(leer("../data/hechos.json").map((h) => [h.id, h.tema]));
escribir(
  "millonario.json",
  preguntas
    .filter((p) => p.modo === "millonario")
    .map((p) => {
      const q = { id: p.id, level: p.nivel, prompt: p.enunciado, options: p.opciones, answer: p.respuesta };
      // Béisbol general (fundamentos): la app limita cuántas entran por partida
      return (p.hechos ?? []).some((id) => tema.get(id) === "fundamentos") ? { ...q, basic: true } : q;
    }),
);

// Contenido redactado de los otros modos (data/contenido/*.json, ya aprobado por el Master/Validador)
escribir(
  "almanaque.json",
  publicados("../data/contenido/almanaque.json").map((x) => ({ id: x.id, prompt: x.enunciado, date: x.fecha })),
);
escribir(
  "quien-es.json",
  publicados("../data/contenido/quien-es.json").map((x) => ({ id: x.id, answer: x.answer, accepted: x.accepted ?? [], clues: x.clues })),
);
escribir(
  "rosco.json",
  publicados("../data/contenido/rosco.json").map((x) => ({ id: x.id, letters: x.letras })),
);

// Más o Menos y autocompletado: se generan directo de los hechos publicados
const hechos = leer("../data/hechos.json").filter((h) => ESTADOS.includes(h.estado));
const stats = hechos
  .filter((h) => h.tema === "estadisticas" && h.datos?.jugador && typeof h.datos.valor === "number" && h.datos.estadistica !== "efectividad")
  .map((h) => ({ id: h.id, player: h.datos.jugador, stat: h.datos.estadistica, value: h.datos.valor, scope: h.datos.alcance, until: h.datos.hasta }));
escribir("mas-o-menos.json", stats);

const nombres = new Set();
for (const h of hechos) if (h.datos?.jugador) nombres.add(h.datos.jugador);
for (const q of publicados("../data/contenido/quien-es.json")) nombres.add(q.answer);
escribir("jugadores.json", [...nombres].sort((a, b) => a.localeCompare(b, "es")));
