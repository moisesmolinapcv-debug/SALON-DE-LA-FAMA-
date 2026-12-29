"use client";

import { useEffect, useState } from "react";
import { StarRule } from "@/components/StarRule";
import { JUEGO_TERMINADO } from "@/components/BarraMarcadores";
import { leerJson, saveDaily, useStored } from "@/lib/daily-store";
import { validarPosiciones, type Posiciones } from "@/lib/posiciones";

const CLAVE = "sdlf:posiciones:v2";

/** Tabla de posiciones de la LVBP. Se pide de nuevo cada vez que termina un juego. Si el servidor no responde se usa la última que se vio; sin ninguna, no se muestra. */
export function TablaPosiciones() {
  const [fresca, setFresca] = useState<Posiciones | null>(null);
  const guardada = useStored(CLAVE);

  useEffect(() => {
    let vigente = true;
    const relojes: ReturnType<typeof setTimeout>[] = [];
    const cargar = (url: string) =>
      fetch(url)
        .then((r) => (r.status === 200 ? r.json() : null))
        .then((j: unknown) => {
          // Lo que llega de la red se revisa antes de pintarlo o guardarlo
          const p = validarPosiciones(j);
          if (!vigente || !p) return;
          setFresca(p);
          saveDaily(CLAVE, p);
        })
        .catch(() => {});
    cargar("/api/posiciones");
    // Cuando la barra de partidos ve terminar un juego, la tabla se pide de nuevo (sin la copia guardada en el camino)
    // y otra vez al minuto y medio, por si el servidor todavía no lo había visto
    const alTerminarJuego = () => {
      cargar(`/api/posiciones?juego=${Date.now()}`);
      relojes.push(setTimeout(() => cargar(`/api/posiciones?juego=${Date.now()}`), 90_000));
    };
    window.addEventListener(JUEGO_TERMINADO, alTerminarJuego);
    return () => {
      vigente = false;
      relojes.forEach(clearTimeout);
      window.removeEventListener(JUEGO_TERMINADO, alTerminarJuego);
    };
  }, []);

  const datos = fresca ?? validarPosiciones(leerJson<Posiciones>(guardada));
  if (!datos) return null;

  return (
    <section aria-labelledby="posiciones" className="mt-10">
      <h2 id="posiciones" className="sr-only">Tabla de posiciones de la LVBP</h2>
      <StarRule label="Posiciones" />
      <div className="plaque mt-5 px-3 pb-4 pt-4">
        <span className="rivet left-2.5 top-2.5" />
        <span className="rivet right-2.5 top-2.5" />
        <table className="t-stat w-full text-[14px]">
          <caption className="t-plaque plaque-engraved pb-2 text-[12px] font-extrabold">{datos.titulo ?? "LVBP · Round Robin"}</caption>
          <thead>
            <tr className="text-[11px] font-bold uppercase tracking-wider text-[#3a2a10]/80">
              <th scope="col" className="py-1 text-left">Equipo</th>
              <th scope="col" className="w-8 py-1 text-right" title="Juegos jugados">JJ</th>
              <th scope="col" className="w-8 py-1 text-right" title="Juegos ganados">JG</th>
              <th scope="col" className="w-8 py-1 text-right" title="Juegos perdidos">JP</th>
              <th scope="col" className="w-12 py-1 text-right" title="Promedio de ganados">AVE</th>
              <th scope="col" className="w-10 py-1 text-right" title="Juegos de diferencia con el líder">DIF</th>
            </tr>
          </thead>
          <tbody>
            {datos.filas.map((f, i) => (
              <tr key={f.id} className="border-t border-[#3a2a10]/25 font-semibold text-ink">
                <th scope="row" className="py-1.5 text-left font-bold">
                  <span className="mr-1.5 inline-block w-4 text-right text-[12px] text-[#3a2a10]/70">{i + 1}</span>
                  {f.equipo}
                </th>
                <td className="py-1.5 text-right">{f.jj}</td>
                <td className="py-1.5 text-right">{f.jg}</td>
                <td className="py-1.5 text-right">{f.jp}</td>
                <td className="py-1.5 text-right">{f.pct}</td>
                <td className="py-1.5 text-right">{f.dif}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
