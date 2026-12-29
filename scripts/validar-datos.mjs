// Valida los datos de la LVBP contra las reglas del PLAN DE TRABAJO §7 y la Edición Round Robin.
// Uso: node scripts/validar-datos.mjs
import { readFileSync, existsSync } from "node:fs";

const dir = new URL("../data/", import.meta.url);
const load = (f) => (existsSync(new URL(f, dir)) ? JSON.parse(readFileSync(new URL(f, dir), "utf8")) : []);

const fuentes = load("fuentes.json");
const hechos = load("hechos.json");
const preguntas = load("preguntas.json");
const almanaque = load("contenido/almanaque.json");
const quienEs = load("contenido/quien-es.json");
const rosco = load("contenido/rosco.json");
const errores = [];
const err = (m) => errores.push(m);

const ESTADOS = ["borrador", "verificado", "cuarentena", "publicado"];
const TEMAS = ["campeones", "equipos", "premios", "records", "sucesos", "peloteros", "estadisticas", "fundamentos"];

// PLAN v1.4 §7.3: estas fuentes no cuentan nunca.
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
unicos(almanaque, "almanaque");
unicos(quienEs, "quien-es");
unicos(rosco, "rosco");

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
    const esNuevoRR = h.edicion === "round-robin" || String(h.id).startsWith("HRR");
    if (esNuevoRR) {
      if (h.fuente_unica === true) err(`${h.id}: hecho nuevo de Edición Round Robin no puede llevar fuente_unica`);
      if (doms.size < 2) err(`${h.id}: hecho nuevo de Edición Round Robin requiere mínimo 2 dominios serios distintos (tiene ${doms.size})`);
    } else if (doms.size === 1 && h.fuente_unica !== true) {
      err(`${h.id}: una sola fuente sin la marca fuente_unica`);
    }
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

// ─── Validación de durabilidad de 8 días (Edición Round Robin) ──────────────
const pubPreguntas = preguntas.filter((p) => p.estado === "publicado" && p.modo === "millonario");
const esBasica = (p) => (p.hechos ?? []).some((id) => hechoPorId.get(id)?.tema === "fundamentos");
let nivelesBasicosAptos = 0;
for (const lvl of [1, 2, 3, 4, 5]) {
  const lvbpCount = pubPreguntas.filter((p) => p.nivel === lvl && !esBasica(p)).length;
  const basCount = pubPreguntas.filter((p) => p.nivel === lvl && esBasica(p)).length;
  if (lvbpCount < 24) err(`millonario nivel ${lvl}: se requieren >= 24 preguntas LVBP publicadas para 8 días (tiene ${lvbpCount})`);
  if (basCount >= 10) nivelesBasicosAptos++;
}
if (nivelesBasicosAptos < 4) err(`millonario básicos: se requieren >= 4 niveles con >= 10 preguntas de fundamentos (tiene ${nivelesBasicosAptos})`);

// El Almanaque
const pubAlm = almanaque.filter((a) => a.estado === "publicado");
if (pubAlm.length < 40) err(`almanaque: se requieren >= 40 sucesos publicados para 8 días (tiene ${pubAlm.length})`);
for (const a of pubAlm) {
  if (!a.enunciado || !a.fecha) err(`${a.id}: falta enunciado o fecha`);
  if (a.fecha && !/^\d{4}(-\d{2}-\d{2})?$/.test(a.fecha)) err(`${a.id}: fecha inválida ${a.fecha}`);
  if (!a.hechos?.length) err(`${a.id}: sin hechos`);
  for (const id of a.hechos ?? []) {
    const h = hechoPorId.get(id);
    if (!h) err(`${a.id}: hecho inexistente ${id}`);
    else if (h.estado !== "publicado") err(`${a.id}: publicado pero ${id} está en ${h.estado}`);
  }
}

// ¿Quién es el pelotero?
const pubQE = quienEs.filter((q) => q.estado === "publicado");
if (pubQE.length < 8) err(`quien-es: se requieren >= 8 fichas publicadas para 8 días (tiene ${pubQE.length})`);
for (const q of pubQE) {
  if (!q.answer || !Array.isArray(q.clues) || q.clues.length !== 6) err(`${q.id}: requiere answer y exactamente 6 pistas`);
  if (!q.hechos?.length) err(`${q.id}: sin hechos`);
  for (const id of q.hechos ?? []) {
    const h = hechoPorId.get(id);
    if (!h) err(`${q.id}: hecho inexistente ${id}`);
    else if (h.estado !== "publicado") err(`${q.id}: publicado pero ${id} está en ${h.estado}`);
  }
}

// Rosco del Diamante
const pubRosco = rosco.filter((r) => r.estado === "publicado");
if (pubRosco.length < 8) err(`rosco: se requieren >= 8 roscos publicados para 8 días (tiene ${pubRosco.length})`);
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const paresRosco = new Set();
for (const r of pubRosco) {
  if (!Array.isArray(r.letras) || r.letras.length < 23) err(`${r.id}: debe tener al menos 23 letras`);
  const fundCount = (r.letras ?? []).filter((l) => l.fundamento === true || l.tema === "fundamentos").length;
  if (fundCount > 6) err(`${r.id}: excede el tope de 6 letras de fundamentos (${fundCount})`);
  for (const l of r.letras ?? []) {
    if (!l.letter || !l.clue || !l.answer) err(`${r.id}: letra incompleta ${JSON.stringify(l)}`);
    const key = `${l.letter}:${norm(l.answer)}`;
    if (paresRosco.has(key)) err(`${r.id}: par (letra, respuesta) repetido en roscos: ${l.letter} -> ${l.answer}`);
    paresRosco.add(key);
  }
  for (const id of r.hechos ?? []) {
    const h = hechoPorId.get(id);
    if (!h) err(`${r.id}: hecho inexistente ${id}`);
    else if (h.estado !== "publicado") err(`${r.id}: publicado pero ${id} está en ${h.estado}`);
  }
}

// Más o Menos
const statsPub = hechos.filter((h) => h.estado === "publicado" && h.tema === "estadisticas" && h.datos?.jugador && typeof h.datos.valor === "number" && h.datos.estadistica !== "efectividad");
for (const h of statsPub) {
  if (String(h.datos.alcance ?? "").toLowerCase() === "carrera") err(`${h.id}: estadística de Más o Menos no puede usar alcance 'carrera' en Edición Round Robin`);
}
let duelosUnicos = 0;
for (let i = 0; i < statsPub.length; i++) {
  for (let j = i + 1; j < statsPub.length; j++) {
    const a = statsPub[i].datos;
    const b = statsPub[j].datos;
    if (a.estadistica === b.estadistica && a.alcance === b.alcance && a.jugador !== b.jugador && a.valor !== b.valor) duelosUnicos++;
  }
}
if (duelosUnicos < 40) err(`mas-o-menos: se requieren >= 40 duelos comparables únicos para 8 días (tiene ${duelosUnicos})`);

const cuenta = (lista, estado) => lista.filter((x) => x.estado === estado).length;
console.log(`Fuentes: ${fuentes.length}`);
console.log(`Hechos: ${hechos.length} (publicados ${cuenta(hechos, "publicado")}, cuarentena ${cuenta(hechos, "cuarentena")})`);
console.log(`Preguntas Millonario: ${preguntas.length} (publicadas ${pubPreguntas.length})`);
console.log(`Almanaque publicados: ${pubAlm.length}`);
console.log(`¿Quién es? publicados: ${pubQE.length}`);
console.log(`Roscos publicados: ${pubRosco.length}`);
console.log(`Más o Menos: ${statsPub.length} hechos → ${duelosUnicos} duelos comparables únicos`);
if (errores.length) {
  console.error(`\n${errores.length} errores:`);
  errores.forEach((e) => console.error(" - " + e));
  process.exit(1);
}
console.log("\nDatos válidos según PLAN §7 y Edición Round Robin (8 días).");
