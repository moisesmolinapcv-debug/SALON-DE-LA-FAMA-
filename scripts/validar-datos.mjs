// Valida los datos de la LVBP contra las reglas del PLAN DE TRABAJO §7.
// Uso: node scripts/validar-datos.mjs
import { readFileSync, existsSync } from "node:fs";

const dir = new URL("../data/", import.meta.url);
const load = (f) => (existsSync(new URL(f, dir)) ? JSON.parse(readFileSync(new URL(f, dir), "utf8")) : []);

const fuentes = load("fuentes.json");
const hechos = load("hechos.json");
const preguntas = load("preguntas.json");
const errores = [];
const err = (m) => errores.push(m);

const ESTADOS = ["borrador", "verificado", "cuarentena", "publicado"];
const TEMAS = ["campeones", "equipos", "premios", "records", "sucesos", "peloteros", "estadisticas", "fundamentos"];

// PLAN v1.4 §7.3: basta una fuente seria; estas no cuentan nunca (decisión de Victor y Master).
const EXCLUIDAS = ["grokipedia.com", "clubensayos.com", "thesportsdb.com", "twitter.com", "x.com", "facebook.com", "instagram.com", "tiktok.com", "reddit.com", "blogspot.com", "wordpress.com", "medium.com"];

function unicos(lista, nombre) {
  const vistos = new Set();
  for (const x of lista) {
    if (vistos.has(x.id)) err(`${nombre}: id repetido ${x.id}`);
    vistos.add(x.id);
  }
}
unicos(fuentes, "fuentes");
unicos(hechos, "hechos");
unicos(preguntas, "preguntas");

const fuentePorId = new Map(fuentes.map((f) => [f.id, f]));
for (const f of fuentes) {
  try {
    const u = new URL(f.url);
    if (u.protocol !== "https:" && u.protocol !== "http:") err(`${f.id}: URL inválida`);
  } catch {
    err(`${f.id}: URL inválida`);
  }
  if (!f.consultado) err(`${f.id}: falta fecha de consulta`);
}

const dominio = (url) => new URL(url).hostname.replace(/^www\./, "").split(".").slice(-2).join(".");
const hechoPorId = new Map(hechos.map((h) => [h.id, h]));

for (const h of hechos) {
  if (!ESTADOS.includes(h.estado)) err(`${h.id}: estado inválido`);
  if (!TEMAS.includes(h.tema)) err(`${h.id}: tema inválido`);
  if (!h.enunciado) err(`${h.id}: falta enunciado`);
  if (h.fecha && !/^\d{4}(-\d{2}-\d{2})?$/.test(h.fecha)) err(`${h.id}: fecha con formato inválido`);
  for (const r of h.fuentes ?? []) {
    if (!fuentePorId.has(r.fuente)) err(`${h.id}: fuente inexistente ${r.fuente}`);
    if (h.estado !== "cuarentena" && (!r.cita || r.cita.trim().length < 8)) err(`${h.id}: cita vacía o muy corta en ${r.fuente}`);
  }
  if (h.estado === "publicado" || h.estado === "verificado") {
    const validas = (h.fuentes ?? []).filter((r) => fuentePorId.has(r.fuente)).map((r) => dominio(fuentePorId.get(r.fuente).url));
    const doms = new Set(validas.filter((d) => !EXCLUIDAS.includes(d)));
    if (doms.size < 1) err(`${h.id}: ${h.estado} sin ninguna fuente seria`);
    if (validas.some((d) => EXCLUIDAS.includes(d))) err(`${h.id}: cita una fuente excluida`);
    if (doms.size === 1 && h.fuente_unica !== true) err(`${h.id}: una sola fuente sin la marca fuente_unica`);
    if (!h.verificacion?.por) err(`${h.id}: ${h.estado} sin registro de verificación`);
  }
}

for (const p of preguntas) {
  if (p.modo !== "millonario") err(`${p.id}: modo no soportado aún (${p.modo})`);
  if (!(p.nivel >= 1 && p.nivel <= 5)) err(`${p.id}: nivel fuera de 1-5`);
  if (!Array.isArray(p.opciones) || p.opciones.length !== 4) err(`${p.id}: debe tener 4 opciones`);
  else if (new Set(p.opciones.map((o) => o.trim().toLowerCase())).size !== 4) err(`${p.id}: opciones repetidas`);
  if (!(p.respuesta >= 0 && p.respuesta <= 3)) err(`${p.id}: respuesta fuera de rango`);
  if (!p.hechos?.length) err(`${p.id}: sin hechos que la respalden`);
  for (const id of p.hechos ?? []) {
    const h = hechoPorId.get(id);
    if (!h) err(`${p.id}: hecho inexistente ${id}`);
    else if (p.estado === "publicado" && h.estado !== "publicado") err(`${p.id}: publicada pero ${id} está en ${h.estado}`);
  }
}

const cuenta = (lista, estado) => lista.filter((x) => x.estado === estado).length;
console.log(`Fuentes: ${fuentes.length}`);
console.log(`Hechos: ${hechos.length} (publicados ${cuenta(hechos, "publicado")}, cuarentena ${cuenta(hechos, "cuarentena")})`);
console.log(`Preguntas: ${preguntas.length} (publicadas ${cuenta(preguntas, "publicado")})`);
if (errores.length) {
  console.error(`\n${errores.length} errores:`);
  errores.forEach((e) => console.error(" - " + e));
  process.exit(1);
}
console.log("\nDatos válidos según PLAN §7.");
