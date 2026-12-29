"use client";

import { useCallback, useMemo, useState } from "react";
import content from "@/content/millonario.json";
import { dailyKey } from "@/lib/daily";
import { leerJson, saveDaily, useMounted, useStored } from "@/lib/daily-store";
import { completarReto, libresDelDia, marcarLibres } from "@/lib/progreso";
import { tarjetaSimple } from "@/lib/retos-nube";
import { bancoLibre, buildLadder, escaleraDelDia, LIBRES_POR_DIA, libreSeed, type Question } from "@/lib/millonario";
import Link from "next/link";
import { Countdown } from "@/components/Countdown";
import { ShareCard } from "@/components/ShareCard";
import { useCuenta } from "@/components/SyncCuenta";
import { hayServidor } from "@/lib/supabase";
import { MillonarioGame, ResultCard, type Modo, type Resultado } from "./MillonarioGame";

const QUESTIONS = content as Question[];

export function MillonarioLoader({ modo }: { modo: Modo }) {
  const mounted = useMounted();
  const cuenta = useCuenta();
  // La fecha y el azar solo existen en el navegador; en el servidor se pinta el telón.
  // El reto del día y las partidas libres esperan a saber qué ya jugó la cuenta en otro dispositivo (ver alCambiarSesion).
  if (!mounted || (hayServidor && cuenta.id && !cuenta.retosListos)) return <Curtain />;
  return modo === "diario" ? <Diario /> : <LibreConGuardia />;
}

function Diario() {
  const [day] = useState(() => dailyKey());
  const storeKey = `sdlf:millonario:${day}`;
  const saved = useStored(storeKey);
  // Se fija si el reto ya estaba jugado al entrar, para no saltar del juego al aviso al terminar
  const [alreadyPlayed] = useState(() => saved !== null);
  const [inicio] = useState(() => Date.now());
  const game = useMemo(() => escaleraDelDia(QUESTIONS, day), [day]);
  const onFinish = useCallback(
    (r: Resultado) => {
      saveDaily(storeKey, { ...r, at: Date.now(), segundos: Math.max(1, Math.round((Date.now() - inicio) / 1000)) });
      completarReto("millonario", day);
    },
    [storeKey, day, inicio],
  );

  const previo = alreadyPlayed ? leerJson<Resultado & { sinDetalle?: boolean }>(saved) : null;
  if (previo?.sinDetalle) return <ShareCard modeId="millonario" modeTitle="El Millonario" result={tarjetaSimple(previo.runs)} modo="diario" />;
  if (previo) return <ResultCard modo="diario" {...previo} />;
  return <MillonarioGame game={game} modo="diario" onFinish={onFinish} />;
}

/** El juego libre viene después del reto del día: sin el diario hecho (en este o en otro dispositivo) se manda primero a jugarlo. */
function LibreConGuardia() {
  const [day] = useState(() => dailyKey());
  const diario = useStored(`sdlf:millonario:${day}`);
  if (diario === null) return <PrimeroElDiario />;
  return <Libre />;
}

function PrimeroElDiario() {
  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center" role="status">
      <p className="t-script text-2xl text-gold-bright">Primero lo primero</p>
      <h1 className="t-marquee t-marquee-shadow text-[28px] text-cream">Juega el reto del día</h1>
      <p className="text-[15px] text-cream-dim">El juego libre se abre cuando terminas el reto del día de El Millonario.</p>
      <Link href="/jugar/millonario" className="t-marquee mt-2 grid min-h-14 w-full place-items-center rounded-xl bg-gold-bright text-[17px] text-ink">
        Ir al reto del día
      </Link>
      <Link href="/" className="text-[15px] font-semibold uppercase tracking-wider text-cream-dim">
        Volver a las salas
      </Link>
    </div>
  );
}

type LibreEstado = { n: number; active: number | null }; // partidas empezadas hoy y la que sigue abierta

/** Partidas libres de hoy: lo que valga más entre este teléfono y la cuenta (el progreso sincronizado). */
function leerLibre(key: string, dia: string): LibreEstado {
  let local: LibreEstado = { n: 0, active: null };
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null");
    if (v && Number.isInteger(v.n)) local = { n: Math.max(0, Math.min(LIBRES_POR_DIA, v.n)), active: Number.isInteger(v.active) ? v.active : null };
  } catch {
    // almacenamiento bloqueado o dañado: se empieza de cero
  }
  const n = Math.max(local.n, libresDelDia(dia));
  // Si la cuenta ya empezó más partidas en otro dispositivo, la que estaba abierta aquí quedó atrás
  return { n, active: n > local.n ? null : local.active };
}

function escribirLibre(key: string, dia: string, e: LibreEstado) {
  try {
    localStorage.setItem(key, JSON.stringify(e));
  } catch {
    // sin almacenamiento el tope no se puede recordar en este teléfono; la cuenta lo guarda aparte
  }
  // Aparte del dibujo: avisar a otras pantallas durante el render daría error de React
  queueMicrotask(() => marcarLibres(dia, e.n));
}

/**
 * Juego libre con tope de 3 partidas al día. Cada partida sale de una semilla fija (día + número),
 * así recargar o borrar los datos del navegador repite las mismas 3 escaleras y no abre preguntas nuevas.
 * Solo usa la mitad "libre" del banco de la semana, que no se cruza con el reto del día.
 */
function Libre() {
  const [day] = useState(() => dailyKey());
  const key = `sdlf:millonario-libre:${day}`;
  // Idempotente a propósito: React puede ejecutar el inicializador dos veces
  const [idx, setIdx] = useState<number | null>(() => {
    const e = leerLibre(key, day);
    if (e.active !== null) return e.active;
    if (e.n >= LIBRES_POR_DIA) return null;
    escribirLibre(key, day, { n: e.n + 1, active: e.n });
    return e.n;
  });
  const pool = useMemo(() => bancoLibre(QUESTIONS, day), [day]);
  const game = useMemo(() => (idx === null ? null : buildLadder(pool, libreSeed(day, idx))), [pool, day, idx]);
  const onFinish = useCallback(() => escribirLibre(key, day, { n: leerLibre(key, day).n, active: null }), [key, day]);
  const onReplay = useCallback(() => {
    const e = leerLibre(key, day);
    if (e.n >= LIBRES_POR_DIA) return setIdx(null);
    escribirLibre(key, day, { n: e.n + 1, active: e.n });
    setIdx(e.n);
  }, [key, day]);

  if (idx === null || !game) return <CupoAgotado />;
  const quedan = LIBRES_POR_DIA - (idx + 1);
  return <MillonarioGame key={idx} game={game} modo="libre" onFinish={onFinish} onReplay={quedan > 0 ? onReplay : undefined} libreInfo={{ numero: idx + 1, total: LIBRES_POR_DIA }} />;
}

function CupoAgotado() {
  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center" role="status">
      <p className="t-script text-2xl text-gold-bright">Se acabó el bullpen de hoy</p>
      <h1 className="t-marquee t-marquee-shadow text-[28px] text-cream">¡Tres partidas libres!</h1>
      <p className="text-[15px] text-cream-dim">
        Cada día hay {LIBRES_POR_DIA} partidas libres. Mañana habrá {LIBRES_POR_DIA} nuevas, en <Countdown />.
      </p>
      <Link href="/jugar/millonario" className="t-marquee mt-2 grid min-h-14 w-full place-items-center rounded-xl bg-gold-bright text-[17px] text-ink">
        Ir al reto del día
      </Link>
      <Link href="/" className="text-[15px] font-semibold uppercase tracking-wider text-cream-dim">
        Volver a las salas
      </Link>
    </div>
  );
}

function Curtain() {
  return (
    <div className="grid min-h-[100dvh] place-items-center" role="status">
      <p className="t-marquee text-xl text-gold-bright">Abriendo el estadio…</p>
    </div>
  );
}
