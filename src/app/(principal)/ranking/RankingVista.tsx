"use client";

import Link from "next/link";
import { LigasPanel } from "@/components/LigasPanel";
import { ParleySticker } from "@/components/ParleySticker";
import { SelloParley } from "@/components/SelloParley";
import { useEffect, useState } from "react";
import { Pantalla } from "@/components/Pantalla";
import { useCuenta } from "@/components/SyncCuenta";
import { MODES } from "@/lib/modes";
import { cargarRanking, type FilaRanking } from "@/lib/cuenta";
import { hayServidor, nombreEquipo } from "@/lib/supabase";

type Vista = "semana" | "hoy" | "fanaticadas" | "ligas";
const VISTAS: { id: Vista; texto: string }[] = [
  { id: "semana", texto: "Semana" },
  { id: "hoy", texto: "Hoy" },
  { id: "fanaticadas", texto: "Fanaticadas" },
  { id: "ligas", texto: "Ligas" },
];

export function RankingVista() {
  const cuenta = useCuenta();
  const [vista, setVista] = useState<Vista>("semana");
  const [modo, setModo] = useState<string>("millonario");
  const [filas, setFilas] = useState<FilaRanking[] | null | undefined>(undefined); // undefined = cargando, null = falló

  useEffect(() => {
    if (!hayServidor || vista === "ligas") return;
    let vigente = true;
    void cargarRanking(vista === "semana" ? "semanal" : vista === "hoy" ? "diario" : "fanaticadas", modo).then((r) => {
      if (vigente) setFilas(r);
    });
    return () => {
      vigente = false;
    };
  }, [vista, modo]);

  return (
    <>
      <Pantalla className="mx-auto w-full max-w-md px-4 pb-28" style={{ paddingTop: "calc(var(--safe-top) + 16px)" }}>
        <header className="text-center">
          <p className="t-script text-2xl text-gold-bright">la fanaticada que más sabe</p>
          <h1 className="t-marquee t-marquee-shadow text-[30px] text-cream">Ranking y ligas</h1>
          <p className="mt-1 text-[14px] text-cream-dim">
            Liga presentada por{" "}
            <a href="https://parley.la" target="_blank" rel="noopener noreferrer">
              <ParleySticker />
            </a>
          </p>
        </header>

        {!hayServidor ? (
          <p className="mt-8 text-center text-[15px] text-cream-dim">El ranking abre muy pronto. Mientras tanto, juega los retos del día y arma tu racha.</p>
        ) : (
          <>
            <div role="tablist" aria-label="Tipo de ranking" className="mt-5 grid grid-cols-4 gap-1.5">
              {VISTAS.map((v) => (
                <button
                  key={v.id}
                  role="tab"
                  aria-selected={vista === v.id}
                  onClick={() => {
                    setFilas(undefined);
                    setVista(v.id);
                  }}
                  className={`min-h-11 rounded-xl border-2 px-0.5 text-[11px] font-semibold uppercase tracking-normal ${vista === v.id ? "border-gold-bright bg-gold-bright text-ink" : "border-cream/25 text-cream"}`}
                >
                  {v.texto}
                </button>
              ))}
            </div>

            {vista === "hoy" && (
              <div className="mt-3">
                <label htmlFor="modo-ranking" className="sr-only">
                  Modo
                </label>
                <select
                  id="modo-ranking"
                  value={modo}
                  onChange={(e) => {
                    setFilas(undefined);
                    setModo(e.target.value);
                  }}
                  className="ticket min-h-11 w-full px-3 text-[16px] font-semibold text-ink"
                >
                  {MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {vista === "ligas" ? (
              <LigasPanel />
            ) : (
              <>
            <p className="mt-3 text-center text-[13px] text-cream-dim">
              {vista === "semana" && "Suma de carreras de los retos del día, de lunes a domingo."}
              {vista === "hoy" && "Carreras del reto de hoy."}
              {vista === "fanaticadas" && "Promedio semanal por equipo. Un equipo aparece con al menos 5 jugadores activos."}
            </p>

            <div className="mt-3" aria-live="polite">
              {filas === undefined && <p className="py-8 text-center text-cream-dim">Cargando…</p>}
              {filas === null && <p className="py-8 text-center text-cream-dim">No se pudo cargar el ranking. Intenta de nuevo en un rato.</p>}
              {filas && filas.length === 0 && <p className="py-8 text-center text-cream-dim">Todavía no hay resultados. ¡Sé el primero!</p>}
              {filas && filas.length > 0 && (
                <ol className="grid gap-2">
                  {filas.map((f) => (
                    <li key={`${f.posicion}-${f.alias ?? f.equipo}`} className={`score-tile flex items-center gap-3 px-3 py-2.5 ${f.alias && f.alias === cuenta.alias ? "ring-2 ring-gold-bright" : ""}`}>
                      <span className="t-stat w-8 text-center text-[20px] font-bold text-gold-bright">{f.posicion}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[16px] font-semibold text-cream">{f.alias ?? nombreEquipo(f.equipo)}</span>
                        <span className="block truncate text-[12px] text-cream-dim">
                          {f.alias ? nombreEquipo(f.equipo) || "Sin equipo" : `${f.jugadores} jugadores`}
                        </span>
                      </span>
                      <span className="t-stat text-[20px] font-bold text-cream">{f.promedio ?? f.carreras}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {!cuenta.alias && (
              <Link href="/perfil" className="t-marquee mt-5 grid min-h-14 place-items-center rounded-xl bg-gold-bright text-[17px] text-ink">
                {cuenta.id ? "Elige tu alias para aparecer" : "Entra para aparecer en el ranking"}
              </Link>
            )}
              </>
            )}
          </>
        )}
        <SelloParley />
      </Pantalla>
    </>
  );
}
