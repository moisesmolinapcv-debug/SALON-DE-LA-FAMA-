"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { leerJson, saveDaily, useStored } from "@/lib/daily-store";
import { segundosDeCache, terminado, validarJornada, type Jornada, type Juego, type Lado } from "@/lib/marcadores";
import { NOMBRES } from "@/lib/posiciones";

const CLAVE = "sdlf:marcadores";
/** La última jornada guardada en el teléfono sirve de respaldo solo por 12 horas. */
const RESPALDO_MS = 12 * 60 * 60 * 1000;
/** Aviso para la tabla de posiciones: terminó un juego y conviene pedirla de nuevo. */
export const JUEGO_TERMINADO = "sdlf:juego-terminado";

type Guardada = { guardada: number; jornada: Jornada };
const sinCambios = () => () => {};

const hora = new Intl.DateTimeFormat("es-VE", { hour: "numeric", minute: "2-digit", timeZone: "America/Caracas" });
const dia = new Intl.DateTimeFormat("es-VE", { weekday: "short", day: "numeric", month: "numeric", timeZone: "UTC" });
const ORDINALES = ["primero", "segundo", "tercero", "cuarto", "quinto", "sexto", "séptimo", "octavo", "noveno", "décimo", "undécimo", "duodécimo"];
const ordinal = (n: number) => ORDINALES[n - 1] ?? `inning ${n}`;
const nombre = (l: Lado) => NOMBRES[l.id] ?? l.abrev;
/** Juegos por lote: se ven 2 tarjetas a la vez y las flechas pasan al lote siguiente. */
const POR_LOTE = 2;
/** Ancho de cada tarjeta: la mitad del espacio, menos la separación de 12 px entre las dos. */
const ANCHO_TARJETA = "w-[calc((100%-12px)/2)]";

function etiqueta(j: Jornada): string {
  if (j.tipo === "hoy") return "LVBP · Hoy";
  if (j.tipo === "anoche") return "LVBP · Anoche";
  return `LVBP · Próxima jornada · ${dia.format(new Date(`${j.fecha}T12:00:00Z`))}`;
}

/** Texto corto del estado para la parte de arriba de la tarjeta. */
function estadoCorto(j: Juego): string {
  if (j.estado === "vivo") return j.motivo === "demorado" ? "Demorado" : "En vivo";
  if (j.estado === "programado") return j.motivo === "demorado" ? "Demorado" : hora.format(new Date(j.inicio));
  if (j.estado === "final") return j.inning && j.inning !== j.programadas ? `Final · ${j.inning}` : "Final";
  if (j.estado === "pospuesto") return "Pospuesto";
  if (j.estado === "suspendido") return "Suspendido";
  return "Cancelado";
}

/** Descripción completa para lectores de pantalla. */
function descripcion(j: Juego): string {
  const v = nombre(j.visitante);
  const l = nombre(j.local);
  const marcador = `${v} ${j.visitante.carreras ?? 0}, ${l} ${j.local.carreras ?? 0}`;
  const motivo = j.motivo ? ` por ${j.motivo}` : "";
  if (j.estado === "vivo" && j.inning) return `${marcador}, ${j.alta ? "alta" : "baja"} del ${ordinal(j.inning)}, ${j.outs === 1 ? "un out" : `${j.outs} outs`}`;
  if (j.estado === "programado") return `${v} visita a ${l}, ${hora.format(new Date(j.inicio))}${motivo}`;
  if (j.estado === "final") return `Final: ${marcador}${j.inning && j.inning !== j.programadas ? `, ${j.inning} innings` : ""}${motivo}`;
  return `${v} visita a ${l}: ${estadoCorto(j).toLowerCase()}${motivo}${j.nuevaFecha ? `, nueva fecha ${dia.format(new Date(`${j.nuevaFecha}T12:00:00Z`))}` : ""}`;
}

/** Placa de carreras: al cambiar el número gira como la placa que cuelga el operario, con un destello dorado. */
function Placa({ valor, ganador }: { valor: number | null; ganador?: boolean }) {
  const reducido = useReducedMotion();
  const texto = valor === null ? "" : String(valor);
  return (
    <span className={`placa-num t-stat relative overflow-hidden text-[17px] leading-7 ${ganador ? "font-extrabold" : "font-semibold"}`} style={{ perspective: 200 }}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={texto}
          className="block"
          initial={reducido ? { opacity: 0 } : { rotateX: -90, opacity: 0.4 }}
          animate={reducido ? { opacity: 1 } : { rotateX: 0, opacity: 1, boxShadow: ["0 0 0 0 rgba(216,183,120,0)", "0 0 14px 4px rgba(216,183,120,0.9)", "0 0 0 0 rgba(216,183,120,0)"] }}
          exit={reducido ? { opacity: 0 } : { rotateX: 90, opacity: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 18, boxShadow: { duration: 1.2 } }}
        >
          {texto || " "}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Luces({ letra, total, encendidas, clase }: { letra: string; total: number; encendidas: number; clase: string }) {
  return (
    <span className="flex items-center gap-[3px]" aria-hidden>
      <span className="t-stat mr-0.5 text-[10px] font-bold text-cream-dim">{letra}</span>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`luz ${i < encendidas ? clase : ""}`} />
      ))}
    </span>
  );
}

function Diamante({ bases }: { bases: [boolean, boolean, boolean] }) {
  // Primera a la derecha, segunda arriba, tercera a la izquierda
  const pos: [number, number][] = [[17, 11], [11, 5], [5, 11]];
  return (
    <svg width="22" height="18" viewBox="0 0 22 17" aria-hidden className="shrink-0">
      {pos.map(([x, y], i) => (
        <rect key={i} x={x - 3.2} y={y - 3.2} width="6.4" height="6.4" transform={`rotate(45 ${x} ${y})`} fill={bases[i] ? "var(--gold-bright)" : "rgba(8,16,31,0.85)"} stroke="rgba(243,233,203,0.45)" strokeWidth="0.8" />
      ))}
    </svg>
  );
}

function Tarjeta({ juego, abierta, alTocar, lote }: { juego: Juego; abierta: boolean; alTocar: () => void; lote: "inicio" | "nuevo" | null }) {
  const vivo = juego.estado === "vivo";
  const sinCarreras = juego.estado === "programado" || ((juego.estado === "pospuesto" || juego.estado === "cancelado") && juego.visitante.carreras === null);
  const fila = (l: Lado) => (
    <span className="flex items-center justify-between gap-2">
      <span className={`t-stat text-[16px] tracking-wide ${l.ganador ? "font-extrabold text-cream" : "font-semibold text-cream/85"}`}>{l.abrev}</span>
      {sinCarreras ? null : <Placa valor={l.carreras} ganador={l.ganador} />}
    </span>
  );
  return (
    <button
      type="button"
      onClick={alTocar}
      aria-expanded={abierta}
      aria-controls="detalle-juego"
      aria-label={descripcion(juego)}
      className={`madera flex ${ANCHO_TARJETA} shrink-0 ${lote ? "snap-start snap-always" : ""} ${lote === "nuevo" ? "ml-5" : ""} flex-col gap-1.5 px-3 pb-2.5 pt-2 text-left ${abierta ? "ring-2 ring-gold-bright" : ""}`}
    >
      <span className="t-stat flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gold-bright">
        {vivo && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-flag-red" aria-hidden />}
        {estadoCorto(juego)}
      </span>
      {fila(juego.visitante)}
      {fila(juego.local)}
      {vivo && juego.inning ? (
        <span className="mt-0.5 flex items-center justify-between gap-1">
          <span className="t-stat text-[12px] font-bold text-cream">{juego.alta ? "▲" : "▼"} {juego.inning}</span>
          <span className="flex flex-col gap-[3px]">
            <Luces letra="B" total={3} encendidas={juego.bolas} clase="luz-bola" />
            <Luces letra="S" total={2} encendidas={juego.strikes} clase="luz-roja" />
            <Luces letra="O" total={2} encendidas={Math.min(juego.outs, 2)} clase="luz-roja" />
          </span>
          <Diamante bases={juego.bases} />
        </span>
      ) : juego.estado === "pospuesto" && juego.nuevaFecha ? (
        <span className="t-stat text-[11px] text-cream-dim">Nueva fecha: {dia.format(new Date(`${juego.nuevaFecha}T12:00:00Z`))}</span>
      ) : juego.motivo && juego.estado !== "programado" ? (
        <span className="t-stat text-[11px] capitalize text-cream-dim">{juego.motivo}</span>
      ) : null}
    </button>
  );
}

/** Línea del juego inning por inning, en una placa de bronce. */
function Detalle({ juego, alCerrar }: { juego: Juego; alCerrar: () => void }) {
  const total = Math.max(juego.programadas, juego.entradas.length);
  const celda = (n: number | null | undefined) => (n === null || n === undefined ? "" : n);
  const fila = (l: Lado, lado: "v" | "l") => (
    <tr className="border-t border-[#3a2a10]/25">
      <th scope="row" className="py-1 pr-2 text-left font-bold">{l.abrev}</th>
      {Array.from({ length: total }, (_, i) => (
        <td key={i} className="w-5 py-1 text-center">{celda(juego.entradas[i]?.[lado])}</td>
      ))}
      <td className="w-6 py-1 pl-1 text-center font-extrabold">{celda(l.carreras)}</td>
      <td className="w-6 py-1 text-center">{celda(l.hits)}</td>
      <td className="w-6 py-1 text-center">{celda(l.errores)}</td>
    </tr>
  );
  return (
    <div id="detalle-juego" className="plaque mx-4 mt-3 px-3 pb-3 pt-3">
      <span className="rivet left-2.5 top-2.5" />
      <span className="rivet right-2.5 top-2.5" />
      <div className="flex items-start justify-between gap-2 px-2">
        <p className="t-plaque plaque-engraved text-[12px] font-extrabold">
          {nombre(juego.visitante)} vs {nombre(juego.local)}
        </p>
        <button type="button" onClick={alCerrar} aria-label="Cerrar el detalle del juego" className="-mt-1 px-1 text-[20px] leading-none text-[#3a2a10]">
          ×
        </button>
      </div>
      <div className="mt-2 overflow-x-auto" data-sin-deslizar>
        <table className="t-stat w-full text-[13px] font-semibold text-ink">
          <caption className="sr-only">Carreras por inning, hits y errores</caption>
          <thead>
            <tr className="text-[11px] font-bold text-[#3a2a10]/80">
              <th scope="col" className="py-1 text-left"><span className="sr-only">Equipo</span></th>
              {Array.from({ length: total }, (_, i) => (
                <th key={i} scope="col" className="py-1 text-center">{i + 1}</th>
              ))}
              <th scope="col" className="py-1 pl-1 text-center" title="Carreras">C</th>
              <th scope="col" className="py-1 text-center" title="Hits">H</th>
              <th scope="col" className="py-1 text-center" title="Errores">E</th>
            </tr>
          </thead>
          <tbody>
            {fila(juego.visitante, "v")}
            {fila(juego.local, "l")}
          </tbody>
        </table>
      </div>
      {juego.estado === "vivo" && (juego.bateador || juego.lanzador) && (
        <p className="t-stat mt-2 px-2 text-[13px] text-ink">
          {juego.bateador && <>Batea: <b>{juego.bateador}</b></>}
          {juego.bateador && juego.lanzador && " · "}
          {juego.lanzador && <>Lanza: <b>{juego.lanzador}</b></>}
        </p>
      )}
    </div>
  );
}

/**
 * Barra de partidos en vivo de la LVBP, arriba del lobby (PLAN v1.38). Habla solo con nuestro servidor:
 * cada 30 segundos con juegos en vivo, más espaciado sin ellos, y nada mientras la app no está en pantalla.
 * Si el servidor no responde se usa la última jornada vista (hasta 12 horas); sin ninguna, la barra no aparece.
 */
export function BarraMarcadores() {
  const [fresca, setFresca] = useState<Jornada | null | undefined>(undefined);
  const [abierto, setAbierto] = useState<number | null>(null);
  const [lote, setLote] = useState(0);
  const carril = useRef<HTMLDivElement>(null);
  const reducido = useReducedMotion();
  const guardadaTexto = useStored(CLAVE);
  const anterior = useRef<Jornada | null>(null);

  useEffect(() => {
    let vigente = true;
    let reloj: ReturnType<typeof setTimeout> | undefined;

    const programar = (jornada: Jornada | null) => {
      clearTimeout(reloj);
      if (!vigente || document.hidden) return;
      reloj = setTimeout(cargar, Math.min(segundosDeCache(jornada, Date.now()), 300) * 1000);
    };

    async function cargar() {
      let jornada: Jornada | null = anterior.current;
      try {
        const r = await fetch("/api/marcadores");
        if (r.status === 204) jornada = null;
        else if (r.status === 200) jornada = validarJornada(await r.json()) ?? jornada;
        if (!vigente) return;
        if (r.status === 204 || r.status === 200) {
          avisarTerminados(anterior.current, jornada);
          anterior.current = jornada;
          setFresca(jornada);
          if (jornada) saveDaily(CLAVE, { guardada: Date.now(), jornada } satisfies Guardada);
        }
      } catch {
        // sin red: se queda lo último que se vio
      }
      programar(jornada);
    }

    const alCambiarVisibilidad = () => {
      if (document.hidden) clearTimeout(reloj);
      else void cargar();
    };
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    void cargar();
    return () => {
      vigente = false;
      clearTimeout(reloj);
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
    };
  }, []);

  // La hora solo se mira en el teléfono: en el servidor no hay respaldo
  const respaldoVigente = useSyncExternalStore(
    sinCambios,
    () => {
      const g = leerJson<Guardada>(guardadaTexto);
      return typeof g?.guardada === "number" && Date.now() - g.guardada < RESPALDO_MS;
    },
    () => false,
  );
  const respaldo = respaldoVigente ? validarJornada(leerJson<Guardada>(guardadaTexto)?.jornada) : null;
  // undefined: todavía no respondió el servidor (o falló) y se usa el respaldo; null: el servidor dijo que no hay nada que mostrar
  const jornada = fresca === undefined ? respaldo : fresca;
  const cantidad = jornada?.juegos.length ?? 0;
  const lotes = Math.ceil(cantidad / POR_LOTE);

  // Entre lotes hay 32 px (los márgenes de 16 px de cada lado): así un lote mide justo el ancho visible y no asoma el borde del siguiente
  const anchoDeLote = (el: HTMLDivElement) => el.clientWidth;
  const medirLote = useCallback(() => {
    const el = carril.current;
    if (el) setLote(Math.round(el.scrollLeft / anchoDeLote(el)));
  }, []);
  // Si la lista cambia (un juego pospuesto, otra jornada) o la pantalla cambia de ancho, el lote se vuelve a medir
  useEffect(() => {
    medirLote();
    window.addEventListener("resize", medirLote);
    return () => window.removeEventListener("resize", medirLote);
  }, [medirLote, cantidad]);

  if (!jornada || !cantidad) return null;
  const detalle = jornada.juegos.find((j) => j.pk === abierto);
  const actual = Math.min(lote, lotes - 1);
  const irA = (n: number) => {
    const el = carril.current;
    if (el) el.scrollTo({ left: Math.max(0, Math.min(n, lotes - 1)) * anchoDeLote(el), behavior: reducido ? "auto" : "smooth" });
  };
  const flecha = (paso: -1 | 1) => (
    <button
      type="button"
      onClick={() => irA(actual + paso)}
      disabled={paso < 0 ? actual === 0 : actual === lotes - 1}
      aria-label={paso < 0 ? "Juegos anteriores" : "Más juegos"}
      aria-controls="carril-juegos"
      className="grid h-8 w-8 place-items-center rounded-full border-2 border-gold-bright/60 text-[18px] font-extrabold leading-none text-gold-bright transition-opacity disabled:opacity-30"
    >
      <span aria-hidden>{paso < 0 ? "‹" : "›"}</span>
    </button>
  );

  return (
    <section aria-labelledby="marcadores" className="-mx-4 mt-4">
      <h2 id="marcadores" className="sr-only">Partidos de la LVBP</h2>
      <div className="flex min-h-8 items-center justify-between gap-2 px-4">
        <p className="t-plaque text-[11px] font-extrabold text-gold-bright" aria-hidden>
          {etiqueta(jornada)}
        </p>
        {lotes > 1 && (
          <span className="flex gap-2">
            {flecha(-1)}
            {flecha(1)}
          </span>
        )}
      </div>
      {/* En el teléfono se desliza con el dedo y frena en cada lote; en la PC se usan las flechas o los puntos */}
      <div
        ref={carril}
        id="carril-juegos"
        onScroll={medirLote}
        data-sin-deslizar
        className="mt-2 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 pt-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {jornada.juegos.map((j, i) => (
          <Tarjeta key={`${j.pk}-${j.fecha}`} juego={j} lote={i % POR_LOTE !== 0 ? null : i === 0 ? "inicio" : "nuevo"} abierta={j.pk === abierto} alTocar={() => setAbierto((a) => (a === j.pk ? null : j.pk))} />
        ))}
        {/* Con un número impar de juegos, el último lote lleva una tarjeta y un hueco: así queda a la izquierda, como las demás */}
        {cantidad % POR_LOTE !== 0 && <span aria-hidden className={`${ANCHO_TARJETA} shrink-0`} />}
      </div>
      {lotes > 1 && (
        <div className="flex justify-center gap-0.5">
          {Array.from({ length: lotes }, (_, n) => (
            <button key={n} type="button" onClick={() => irA(n)} aria-label={`Lote ${n + 1} de ${lotes}`} aria-current={n === actual ? "true" : undefined} className="grid h-6 place-items-center px-1">
              <span className={`block h-[7px] rounded-full transition-all ${n === actual ? "w-[18px] bg-gold-bright" : "w-[7px] bg-gold-bright/30"}`} />
            </button>
          ))}
        </div>
      )}
      {detalle && <Detalle juego={detalle} alCerrar={() => setAbierto(null)} />}
    </section>
  );
}

/** Si un juego que seguía en disputa acaba de terminar, avisa a la tabla de posiciones para que se ponga al día. */
function avisarTerminados(antes: Jornada | null, ahora: Jornada | null) {
  if (!antes || !ahora) return;
  const previos = new Map(antes.juegos.map((j) => [j.pk, j]));
  const nuevo = ahora.juegos.some((j) => j.estado === "final" && previos.has(j.pk) && !terminado(previos.get(j.pk)!));
  if (nuevo) window.dispatchEvent(new Event(JUEGO_TERMINADO));
}
