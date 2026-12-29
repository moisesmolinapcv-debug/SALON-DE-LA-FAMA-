"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useCuenta } from "@/components/SyncCuenta";
import {
  MAX_JUGADORES_POR_LIGA,
  MAX_LIGAS_POR_JUGADOR,
  cargarMisLigas,
  crearLiga,
  expulsarDeLiga,
  rankingDeLiga,
  renombrarLiga,
  salirDeLiga,
  unirseALiga,
  type FilaRanking,
  type Liga,
} from "@/lib/cuenta";
import { nombreEquipo } from "@/lib/supabase";

const botonDorado = "t-marquee min-h-12 w-full rounded-xl bg-gold-bright text-[16px] text-ink shadow disabled:opacity-60";
const campo = "ticket min-h-12 w-full px-3 text-[16px] font-semibold text-ink";

/** Pestaña "Ligas" del ranking: ligas privadas entre amigos, con código de invitación. */
export function LigasPanel() {
  const cuenta = useCuenta();
  const [ligas, setLigas] = useState<Liga[] | null | undefined>(undefined);
  const [nombre, setNombre] = useState("");
  const [codigo, setCodigo] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const recargar = useCallback(async () => setLigas(await cargarMisLigas()), []);
  const puede = Boolean(cuenta.id && cuenta.alias);

  useEffect(() => {
    if (!puede) return;
    let vigente = true;
    void cargarMisLigas().then((l) => vigente && setLigas(l));
    return () => {
      vigente = false;
    };
  }, [puede]);

  if (!cuenta.id || !cuenta.alias) {
    return (
      <Link href="/perfil" className="t-marquee mt-5 grid min-h-14 place-items-center rounded-xl bg-gold-bright text-[17px] text-ink">
        {cuenta.id ? "Elige tu alias para crear o unirte a una liga" : "Entra para crear o unirte a una liga"}
      </Link>
    );
  }

  async function accion(f: () => Promise<string | null>, alTerminar?: () => void) {
    setOcupado(true);
    setMensaje("");
    const error = await f();
    setOcupado(false);
    if (error) setMensaje(error);
    else {
      alTerminar?.();
      await recargar();
    }
  }

  const llena = (ligas?.length ?? 0) >= MAX_LIGAS_POR_JUGADOR;

  return (
    <div className="mt-4 grid gap-4">
      <p className="text-center text-[13px] text-cream-dim">
        Una liga es un ranking semanal (lunes a domingo) solo para tus amigos. Hasta {MAX_JUGADORES_POR_LIGA} jugadores por liga y {MAX_LIGAS_POR_JUGADOR} ligas por jugador.
      </p>

      {ligas === undefined && <p className="py-4 text-center text-cream-dim">Cargando…</p>}
      {ligas === null && <p className="py-4 text-center text-cream-dim">No se pudieron cargar tus ligas. Intenta de nuevo en un rato.</p>}
      {ligas && ligas.length === 0 && <p className="py-2 text-center text-cream-dim">Todavía no estás en ninguna liga.</p>}
      {ligas?.map((l) => <TarjetaLiga key={l.id} liga={l} alias={cuenta.alias} onCambio={recargar} />)}

      {ligas && !llena && (
        <div className="grid gap-4">
          <form
            className="vitrine grid gap-2 px-4 py-4"
            onSubmit={(e) => {
              e.preventDefault();
              void accion(() => crearLiga(nombre), () => setNombre(""));
            }}
          >
            <label htmlFor="liga-nombre" className="t-plaque text-[13px] font-extrabold text-gold-bright">Crear una liga</label>
            <input id="liga-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={24} placeholder="Nombre (3 a 24 letras)" className={campo} autoComplete="off" />
            <button type="submit" disabled={ocupado || nombre.trim().length < 3} className={botonDorado}>Crear liga</button>
          </form>
          <form
            className="vitrine grid gap-2 px-4 py-4"
            onSubmit={(e) => {
              e.preventDefault();
              void accion(() => unirseALiga(codigo), () => setCodigo(""));
            }}
          >
            <label htmlFor="liga-codigo" className="t-plaque text-[13px] font-extrabold text-gold-bright">Unirme con un código</label>
            <input id="liga-codigo" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} maxLength={6} placeholder="Código de 6 letras" className={`${campo} uppercase tracking-widest`} autoComplete="off" autoCapitalize="characters" />
            <button type="submit" disabled={ocupado || codigo.trim().length !== 6} className={botonDorado}>Unirme</button>
          </form>
        </div>
      )}
      {ligas && llena && <p className="text-center text-[14px] text-cream-dim">Estás en {MAX_LIGAS_POR_JUGADOR} ligas, el máximo. Sal de una para crear otra o unirte a otra.</p>}
      {mensaje && <p role="alert" className="text-center text-[15px] font-semibold text-cream">{mensaje}</p>}
    </div>
  );
}

function TarjetaLiga({ liga, alias, onCambio }: { liga: Liga; alias: string | null; onCambio: () => Promise<void> }) {
  const [abierta, setAbierta] = useState(false);
  const [filas, setFilas] = useState<FilaRanking[] | null | undefined>(undefined);
  const [aviso, setAviso] = useState("");
  const [nuevoNombre, setNuevoNombre] = useState(liga.nombre);

  useEffect(() => {
    if (!abierta) return;
    let vigente = true;
    void rankingDeLiga(liga.id).then((r) => vigente && setFilas(r));
    return () => {
      vigente = false;
    };
  }, [abierta, liga.id, liga.miembros]);

  async function compartir() {
    const texto = `Únete a mi liga «${liga.nombre}» en Salón de la Fama. Código: ${liga.codigo}\n${window.location.origin}/ranking`;
    try {
      if (navigator.share) await navigator.share({ text: texto });
      else {
        await navigator.clipboard.writeText(texto);
        setAviso("Invitación copiada.");
      }
    } catch {
      // el jugador cerró el menú de compartir
    }
  }

  async function salir() {
    if (!window.confirm(`¿Salir de «${liga.nombre}»?`)) return;
    if (await salirDeLiga(liga.id)) await onCambio();
    else setAviso("No se pudo salir. Intenta de nuevo.");
  }

  async function expulsar(aliasMiembro: string) {
    if (!window.confirm(`¿Sacar a ${aliasMiembro} de la liga?`)) return;
    if (await expulsarDeLiga(liga.id, aliasMiembro)) await onCambio();
    else setAviso("No se pudo sacar al jugador.");
  }

  async function renombrar() {
    if (await renombrarLiga(liga.id, nuevoNombre)) {
      setAviso("Nombre cambiado.");
      await onCambio();
    } else setAviso("No se pudo cambiar el nombre.");
  }

  return (
    <section className="vitrine px-4 py-3" aria-label={`Liga ${liga.nombre}`}>
      <button type="button" onClick={() => setAbierta((a) => !a)} aria-expanded={abierta} className="flex min-h-12 w-full items-center justify-between gap-3 text-left">
        <span className="min-w-0">
          <span className="block truncate text-[18px] font-bold text-cream">{liga.nombre}</span>
          <span className="block text-[12px] text-cream-dim">{liga.miembros} {liga.miembros === 1 ? "jugador" : "jugadores"}{liga.soyDueno ? " · eres el administrador" : ""}</span>
        </span>
        <span aria-hidden className="text-gold-bright">{abierta ? "▲" : "▼"}</span>
      </button>

      {abierta && (
        <div className="mt-2 grid gap-3">
          {filas === undefined && <p className="py-2 text-center text-cream-dim">Cargando…</p>}
          {filas === null && <p className="py-2 text-center text-cream-dim">No se pudo cargar la liga.</p>}
          {filas && (
            <ol className="grid gap-2">
              {filas.map((f) => (
                <li key={f.alias} className={`score-tile flex items-center gap-3 px-3 py-2 ${f.alias === alias ? "ring-2 ring-gold-bright" : ""}`}>
                  <span className="t-stat w-7 text-center text-[18px] font-bold text-gold-bright">{f.posicion}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-cream">{f.alias}</span>
                    <span className="block truncate text-[12px] text-cream-dim">{nombreEquipo(f.equipo) || "Sin equipo"} · {f.retos} {f.retos === 1 ? "reto" : "retos"}</span>
                  </span>
                  <span className="t-stat text-[18px] font-bold text-cream">{f.carreras}</span>
                  {liga.soyDueno && f.alias !== alias && f.alias && (
                    <button type="button" onClick={() => void expulsar(f.alias as string)} aria-label={`Sacar a ${f.alias}`} className="min-h-11 min-w-11 text-[18px] text-cream-dim">✕</button>
                  )}
                </li>
              ))}
            </ol>
          )}

          <p className="text-center text-[14px] text-cream-dim">
            Código para invitar: <span className="t-stat select-all text-[20px] font-bold tracking-widest text-gold-bright">{liga.codigo}</span>
          </p>
          <button type="button" onClick={() => void compartir()} className="min-h-11 rounded-xl border-2 border-gold-bright/60 px-4 text-[14px] font-semibold uppercase tracking-wider text-gold-bright">Invitar amigos</button>

          {liga.soyDueno && (
            <div className="grid gap-2">
              <label htmlFor={`ren-${liga.id}`} className="sr-only">Nombre de la liga</label>
              <input id={`ren-${liga.id}`} value={nuevoNombre} onChange={(e) => setNuevoNombre(e.target.value)} maxLength={24} className={campo} />
              <button type="button" onClick={() => void renombrar()} disabled={nuevoNombre.trim().length < 3 || nuevoNombre.trim() === liga.nombre} className="min-h-11 rounded-xl border-2 border-cream/25 px-4 text-[14px] font-semibold uppercase tracking-wider text-cream disabled:opacity-50">Cambiar nombre</button>
            </div>
          )}
          <button type="button" onClick={() => void salir()} className="min-h-11 text-[14px] font-semibold text-cream-dim underline underline-offset-4">Salir de la liga</button>
          {aviso && <p role="status" className="text-center text-[14px] text-cream-dim">{aviso}</p>}
        </div>
      )}
    </section>
  );
}
