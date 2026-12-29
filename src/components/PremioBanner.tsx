"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useCuenta } from "@/components/SyncCuenta";
import { reclamarPremio, type RespuestaPremio } from "@/lib/cuenta";
import { dailyKey } from "@/lib/daily";
import { useStoredJoined } from "@/lib/daily-store";
import { cartaDeMuestra, cartaPorId } from "@/lib/cartas-bono";
import { COMO_GANAR, ganoModo, idCorto, MODOS_PREMIO, NOMBRE_MODO, URL_ACTIVAR_CODIGO, URL_ACTIVAR_CODIGO_MOVIL, URL_TERMINOS_PROMO, esModoPremio, type ModoPremio } from "@/lib/premio";
import { ParleySticker } from "@/components/ParleySticker";
import { SobreBono, useSobreAbierto } from "@/components/SobreBono";
import { CodigoCopiable, GuiaBono, copiar } from "@/components/GuiaBono";
import { Countdown } from "@/components/Countdown";
import { hayServidor } from "@/lib/supabase";

export function IdCopiable({ id }: { id: string }) {
  const [copiado, setCopiado] = useState(false);

  const alCopiar = async () => {
    const ok = await copiar(id);
    if (ok) {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    }
  };

  return (
    <div className="inline-flex items-center justify-center gap-1.5 text-[12px] text-cream-dim">
      <span>ID de premio:</span>
      <span className="t-stat font-bold text-cream select-all">{id}</span>
      <button
        type="button"
        onClick={alCopiar}
        aria-label="Copiar ID de premio"
        className="inline-flex items-center gap-1 rounded border border-gold-bright/50 bg-navy-950/70 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-gold-bright hover:bg-gold-bright/15 active:scale-95 transition-all"
      >
        {copiado ? (
          <span className="text-hit">✓ Copiado</span>
        ) : (
          <>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
              <rect x="9" y="9" width="12" height="12" rx="2" />
              <path d="M5 15V5a2 2 0 0 1 2-2h10" />
            </svg>
            Copiar
          </>
        )}
      </button>
    </div>
  );
}

type Victoria = { modo: ModoPremio; runs: number; at: number };

/** Modo con que se ganó primero hoy, según los resultados guardados en este teléfono. */
function usePrimeraVictoria(): Victoria | null {
  const dia = useSyncExternalStore(() => () => {}, dailyKey, () => "");
  const junto = useStoredJoined(MODOS_PREMIO.map((m) => `sdlf:${m}:${dia}`));
  return useMemo(() => {
    const partes = junto.split("\u0001");
    let mejor: Victoria | null = null;
    MODOS_PREMIO.forEach((modo, i) => {
      if (!partes[i]) return;
      try {
        const r = JSON.parse(partes[i]) as { runs?: number; at?: number };
        const runs = Number(r.runs);
        if (!ganoModo(modo, runs)) return;
        const at = Number.isFinite(Number(r.at)) ? Number(r.at) : Number.MAX_SAFE_INTEGER - (MODOS_PREMIO.length - i);
        if (!mejor || at < mejor.at) mejor = { modo, runs, at };
      } catch {
        // resultado dañado: no cuenta
      }
    });
    return mejor;
  }, [junto]);
}

/** Aviso al terminar un reto del día: si se ganó, el bono; si no, lo que faltó. Nada en juego libre. */
export function PremioBanner({ modeId, runs, modo }: { modeId: string; runs: number; modo: "diario" | "libre" }) {
  const primera = usePrimeraVictoria();
  if (modo !== "diario" || !esModoPremio(modeId)) return null;
  if (!ganoModo(modeId, runs)) {
    return (
      <p className="mt-4 text-center text-[14px] text-cream-dim">
        Esta vez no alcanzó para el bono de hoy: {COMO_GANAR[modeId].toLowerCase()} Tuviste {runs} {runs === 1 ? "carrera" : "carreras"}.{" "}
        <Link href="/reglas" className="underline">Reglas y premios</Link>
      </p>
    );
  }
  // El bono es del primer modo ganado; si ese fue otro, este aviso lo recuerda
  const ganador = primera && primera.modo !== modeId ? primera : { modo: modeId, runs, at: 0 };
  return <Bono ganador={ganador} propio={ganador.modo === modeId} plegable={false} />;
}

/** Bono pendiente de reclamar: aparece en el lobby y el perfil si hoy se ganó algún modo. */
export function PremioDelDia() {
  const primera = usePrimeraVictoria();
  if (!primera) return null;
  return <Bono ganador={primera} propio plegable />;
}

function Bono({ ganador, propio, plegable }: { ganador: Victoria; propio: boolean; plegable: boolean }) {
  const cuenta = useCuenta();
  const [respuesta, setRespuesta] = useState<RespuestaPremio | null>(null);
  const [intento, setIntento] = useState(0);
  const dia = useSyncExternalStore(() => () => {}, dailyKey, () => "");
  const abierto = useSobreAbierto(dia);
  // Desafío 1 (Victor, v1.43): en el lobby la tarjeta NUNCA se despliega sola al entrar o cambiar de pestaña.
  // Siempre inicia en modal corto, y solo se despliega si el usuario toca "Ver cómo usarlo".
  const [desplegado, setDesplegado] = useState(false);
  const plegado = plegable && abierto && !desplegado;
  const movil = useSyncExternalStore(() => () => {}, () => /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent), () => false);
  const urlActivar = movil ? URL_ACTIVAR_CODIGO_MOVIL : URL_ACTIVAR_CODIGO;
  const puedeConsultar = hayServidor && Boolean(cuenta.id && cuenta.alias);
  // Si el bono de hoy ya era de otro modo (ganado en otro dispositivo), la carta es la de ese modo
  const delOtro = respuesta?.estado === "ya_tenia_otro" && respuesta.carta && respuesta.modo && esModoPremio(respuesta.modo) ? respuesta.modo : null;

  useEffect(() => {
    if (!puedeConsultar) return;
    let vivo = true;
    void reclamarPremio(ganador.modo).then((r) => vivo && setRespuesta(r));
    return () => {
      vivo = false;
    };
  }, [puedeConsultar, ganador.modo, intento]);

  const nombre = NOMBRE_MODO[delOtro ?? ganador.modo];
  let cuerpo: React.ReactNode;
  if (hayServidor && !cuenta.listo) {
    cuerpo = <p className="text-[15px] text-cream-dim">Revisando tu bono…</p>;
  } else if (hayServidor && !cuenta.id) {
    cuerpo = (
      <>
        <p className="text-[15px] text-cream">Ganaste {propio ? "este modo" : nombre}. Para reclamar el bono de hoy entra con tu cuenta; cuenta solo si lo haces hoy.</p>
        <Link href="/perfil" className="t-marquee mt-3 grid min-h-12 place-items-center rounded-xl bg-gold-bright text-[16px] text-ink shadow">
          Entrar para reclamarlo
        </Link>
      </>
    );
  } else if (hayServidor && !cuenta.alias) {
    cuerpo = (
      <>
        <p className="text-[15px] text-cream">Elige un alias en tu perfil para reclamar el bono de hoy.</p>
        <Link href="/perfil" className="t-marquee mt-3 grid min-h-12 place-items-center rounded-xl bg-gold-bright text-[16px] text-ink shadow">
          Ir a mi perfil
        </Link>
      </>
    );
  } else if (hayServidor && !respuesta) {
    cuerpo = <p className="text-[15px] text-cream-dim">Comprobando tu partida…</p>;
  } else if (respuesta?.estado === "agotado") {
    cuerpo = (
      <div className="py-2">
        <h3 className="t-marquee text-[20px] text-gold-bright">¡Ganaste el reto de hoy!</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-cream">
          Los bonos de esta tanda se han agotado por completo, pero tus carreras siguen sumando a tu racha y al ranking.
        </p>
      </div>
    );
  } else if (respuesta?.estado === "completo") {
    // Ya tiene todos los tipos de bono (PLAN v1.45): sin sobre ni código, y un mensaje cordial
    cuerpo = (
      <div className="py-2">
        <h3 className="t-marquee text-[20px] text-gold-bright">¡Ganaste el reto de hoy!</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-cream">
          Ya conseguiste los {respuesta.tiposTotal ?? 5} tipos de bono que se pueden ganar, así que no te queda ninguno por reclamar. ¡Gracias por jugar con tanto entusiasmo!
          Puedes seguir jugando por diversión: tus carreras seguirán sumando a tu racha y al ranking. ¡Te esperamos mañana!
        </p>
      </div>
    );
  } else if (respuesta?.estado === "agotado_para_ti") {
    // Quedan bonos, pero ninguno de los tipos que a esta cuenta le faltan
    cuerpo = (
      <div className="py-2">
        <h3 className="t-marquee text-[20px] text-gold-bright">¡Ganaste el reto de hoy!</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-cream">
          Los bonos que aún te faltaban se agotaron por ahora. Tus carreras siguen sumando a tu racha y al ranking. ¡Sigue jugando, te esperamos mañana!
        </p>
      </div>
    );
  } else if (respuesta?.estado === "ya_tenia_otro" && !delOtro) {
    // Servidor sin la carta en la respuesta: solo se avisa
    const otro = respuesta.modo && esModoPremio(respuesta.modo) ? NOMBRE_MODO[respuesta.modo] : "otro modo";
    cuerpo = <p className="text-[15px] text-cream">Hoy ya ganaste tu bono con {otro}{/[?!]$/.test(otro) ? "" : "."} Solo hay un bono por día: mañana puedes ganar otro.</p>;
  } else if (respuesta?.estado === "error" || respuesta?.estado === "sin_resultado") {
    cuerpo = (
      <>
        <p className="text-[15px] text-cream">No pudimos comprobar tu bono en este momento.</p>
        <button type="button" onClick={() => setIntento((n) => n + 1)} className="mt-3 min-h-11 rounded-xl border-2 border-gold-bright/60 px-4 text-[15px] font-semibold uppercase tracking-wider text-gold-bright">
          Reintentar
        </button>
      </>
    );
  } else if (respuesta?.estado === "no_gano") {
    cuerpo = <p className="text-[15px] text-cream-dim">El servidor no registró esta partida como ganada. Si crees que es un error, avísanos.</p>;
  } else {
    // otorgado (o, sin servidor, ganado en este teléfono): sobre sorpresa con la carta del día
    const id = respuesta?.premio ? idCorto(respuesta.premio) : null;
    const carta = respuesta?.carta ? cartaPorId(respuesta.carta) : cartaDeMuestra(dia);
    const codigo = respuesta?.codigo ?? carta.codigo;
    const pestana = (
      <button
        type="button"
        aria-expanded={!plegado}
        aria-controls="premio-detalle"
        onClick={() => setDesplegado((d) => !d)}
        className="plaque t-plaque plaque-engraved mx-auto mt-4 flex min-h-11 items-center gap-2 px-5 text-[14px] font-extrabold"
      >
        {plegado ? "Ver cómo usarlo" : "Guardar premio"} <span aria-hidden>{plegado ? "▼" : "▲"}</span>
      </button>
    );
    const pie = (
      <p className="mt-3 text-[13px] text-cream-dim">
        Promoción de <ParleySticker />. Aplican sus{" "}
        <a href={URL_TERMINOS_PROMO} target="_blank" rel="noopener noreferrer" className="underline">términos y condiciones</a>. Activarlo es opcional.{" "}
        <Link href="/reglas" className="underline">Reglas y premios</Link>
      </p>
    );
    cuerpo = plegado ? (
      // Plegado: un boleto compacto con lo esencial para usar el bono sin bajar la pantalla
      <>
        <div className="flex items-center gap-3 text-left">
          <div
            aria-hidden
            className="grid h-[72px] w-[54px] shrink-0 place-items-center rounded-lg shadow-[inset_0_0_0_2px_rgba(255,243,208,0.85)]"
            style={{ background: `linear-gradient(135deg, ${carta.color}, ${carta.color2})` }}
          >
            <span className="t-marquee text-[17px] text-ink">{carta.porcentaje}%</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="t-plaque text-[12px] font-extrabold text-gold-bright">Tu bono del día · {carta.etiqueta}</p>
            <p className="whitespace-nowrap text-[19px] font-bold leading-tight text-cream">
              <span className="text-gold-bright">{carta.porcentaje}% de bono</span> en <ParleySticker className="!h-[1.2em]" />
            </p>
            <p className="text-[13px] text-cream-dim">La carta vence en <Countdown /></p>
          </div>
        </div>
        <div className="mt-3">
          <CodigoCopiable codigo={codigo} />
        </div>
        {id && (
          <div className="mt-2 text-center">
            <IdCopiable id={id} />
          </div>
        )}
        <a
          href={urlActivar}
          onClick={() => void copiar(codigo)}
          target="_blank"
          rel="noopener noreferrer"
          className="t-marquee mt-3 grid min-h-12 place-items-center rounded-xl bg-gold-bright text-[16px] text-ink shadow transition-all hover:brightness-110 active:scale-[0.99]"
        >
          Activar ahora
        </a>
        {pestana}
      </>
    ) : (
      <>
        {/* En una sola línea (Victor): la letra se ajusta al ancho disponible */}
        <div className="@container">
          <h3 className="t-marquee whitespace-nowrap text-[min(5.5cqi,22px)] text-gold-bright">¡Ganaste el bono del día!</h3>
        </div>
        <p className="mt-1 text-[15px] text-cream">Lo ganaste en {nombre}</p>
        <SobreBono dia={dia} carta={carta} serie={id} />
        {abierto && (
          <div id="premio-detalle">
            {/* Más grande (Victor): es la noticia principal, en dos líneas pensadas y sin cortes */}
            <div className="@container mt-5">
              <p className="whitespace-nowrap text-[min(8.4cqi,27px)] font-bold leading-tight text-cream">
                Ganaste un <span className="t-marquee text-[1.2em] text-gold-bright">{carta.porcentaje}%</span> de bono
              </p>
              <p className="text-[min(8.4cqi,27px)] font-bold leading-tight text-cream">
                en <ParleySticker className="!h-[1.35em]" />
              </p>
            </div>
            <GuiaBono codigo={codigo} porcentaje={carta.porcentaje} />
            {id && (
              <div className="mt-3 text-center">
                <IdCopiable id={id} />
              </div>
            )}
          </div>
        )}
        {pie}
        {plegable && abierto && pestana}
      </>
    );
  }
  return (
    <section aria-label="Bono del día" className="vitrine mt-4 px-5 py-4 text-center">
      {cuerpo}
    </section>
  );
}
