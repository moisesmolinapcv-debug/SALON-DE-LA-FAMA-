"use client";

import { useState } from "react";
import { useCuenta } from "@/components/SyncCuenta";
import { enviarEnlaceCorreo, entrarConGoogle, guardarPerfil, salir } from "@/lib/cuenta";
import { EQUIPOS, hayServidor } from "@/lib/supabase";

/** Entrada con correo o Google, alias y equipo. No aparece si la app no tiene servidor configurado. */
export function CuentaPanel() {
  const cuenta = useCuenta();
  if (!hayServidor) return null;
  if (!cuenta.listo) return <Caja titulo="Tu cuenta"><p className="text-[15px] text-cream-dim">Cargando…</p></Caja>;
  return cuenta.id ? <Perfil /> : <Entrada />;
}

function Caja({ titulo, children, margen = true }: { titulo: string; children: React.ReactNode; margen?: boolean }) {
  return (
    <section className={`vitrine px-5 py-5 ${margen ? "mt-6" : ""}`} aria-labelledby="cuenta-titulo">
      <h2 id="cuenta-titulo" className="t-marquee text-[20px] text-gold-bright">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

export function Entrada({ obligatoria = false }: { obligatoria?: boolean }) {
  const cuenta = useCuenta();
  const [correo, setCorreo] = useState("");
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  /** El correo queda como opción secundaria (v1.44): el formulario se abre a pedido. */
  const [conCorreo, setConCorreo] = useState(false);

  async function porCorreo(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    const error = await enviarEnlaceCorreo(correo);
    setOcupado(false);
    setMensaje(error ? { tipo: "error", texto: error } : { tipo: "ok", texto: "Te enviamos un enlace. Ábrelo desde este mismo teléfono para entrar." });
  }

  async function porGoogle() {
    const error = await entrarConGoogle();
    if (error) setMensaje({ tipo: "error", texto: error });
  }

  return (
    <Caja titulo={obligatoria ? "Entra para jugar" : "Guarda tu progreso"} margen={!obligatoria}>
      <p className="mt-1 text-[14px] text-cream-dim">{obligatoria ? "Entra una sola vez: tu sesión queda guardada en este teléfono, con tu racha, tus placas y tu lugar en el ranking." : "Entra para guardar tu racha y tus placas, y para aparecer en el ranking. Jugar no requiere cuenta."}</p>
      <span className="t-stat mt-4 inline-flex items-center gap-1.5 rounded-full bg-flag-yellow px-3 py-0.5 text-[13px] font-bold uppercase tracking-wider text-ink">
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
          <path d="M13.5 1.5 4 13.5h6.5L9 22.5l10-13h-6.5z" fill="#f6c445" stroke="#1a1408" strokeWidth="2" strokeLinejoin="round" />
        </svg>
        Recomendado · 1 toque
      </span>
      <div className="btn-google-halo mt-2">
        <button type="button" onClick={porGoogle} className="btn-google t-marquee flex min-h-14 w-full items-center gap-3 rounded-xl pl-2.5 pr-3.5 text-[16px] text-ink">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white shadow-sm" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
          </span>
          <span className="flex-1 text-center">Entrar con Google</span>
          <span className="t-stat text-[26px] font-bold leading-none" aria-hidden>›</span>
        </button>
      </div>
      <div className="mt-5 flex items-center gap-3 text-[14px] text-cream-dim" aria-hidden>
        <span className="h-px flex-1 bg-gold-deep/50" />o<span className="h-px flex-1 bg-gold-deep/50" />
      </div>
      {!conCorreo ? (
        <button type="button" onClick={() => setConCorreo(true)} className="mt-2 min-h-11 w-full text-[15px] font-semibold tracking-wide text-gold-bright underline underline-offset-4">
          Prefiero entrar con mi correo
        </button>
      ) : (
        <form onSubmit={porCorreo} className="mt-2">
          <label htmlFor="correo" className="block text-[14px] font-semibold text-cream">
            O con tu correo
          </label>
          <input
            id="correo"
            type="email"
            required
            autoFocus
            autoComplete="email"
            inputMode="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            placeholder="tucorreo@ejemplo.com"
            className="ticket mt-1 min-h-12 w-full px-4 text-[17px] font-semibold text-ink placeholder:text-ink/50"
          />
          <button type="submit" disabled={ocupado} className="mt-3 min-h-12 w-full rounded-xl border-2 border-gold-bright/60 text-[16px] font-semibold uppercase tracking-wider text-gold-bright disabled:opacity-50">
            {ocupado ? "Enviando…" : "Enviarme el enlace"}
          </button>
        </form>
      )}
      {mensaje && (
        <p role="status" className={`mt-3 text-[14px] font-semibold ${mensaje.tipo === "ok" ? "text-cream" : "text-strike"}`}>
          {mensaje.texto}
        </p>
      )}
      {cuenta.errorAcceso && (
        <p role="alert" className="mt-3 text-[14px] font-semibold text-strike">
          {cuenta.errorAcceso}
        </p>
      )}
    </Caja>
  );
}

export function Perfil({ primeraVez = false }: { primeraVez?: boolean }) {
  const cuenta = useCuenta();
  const [alias, setAlias] = useState(cuenta.alias ?? "");
  const [equipo, setEquipo] = useState(cuenta.equipo ?? "");
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    const error = await guardarPerfil(alias, equipo || null);
    setOcupado(false);
    setMensaje(error ? { tipo: "error", texto: error } : { tipo: "ok", texto: "¡Listo! Ya apareces en el ranking." });
  }

  return (
    <Caja titulo={primeraVez ? "Un último paso" : "Tu cuenta"} margen={!primeraVez}>
      <p className="mt-1 text-[14px] text-cream-dim">{primeraVez ? "Elige el alias con el que aparecerás en el ranking." : `Entraste como ${cuenta.correo ?? "jugador"}.`}</p>
      <form onSubmit={guardar} className="mt-4">
        <label htmlFor="alias" className="block text-[14px] font-semibold text-cream">
          Alias para el ranking
        </label>
        <input
          id="alias"
          value={alias}
          onChange={(e) => setAlias(e.target.value)}
          minLength={3}
          maxLength={16}
          required
          autoComplete="nickname"
          placeholder="Ej.: El Zurdo"
          className="ticket mt-1 min-h-12 w-full px-4 text-[17px] font-semibold text-ink placeholder:text-ink/50"
        />
        <label htmlFor="equipo" className="mt-3 block text-[14px] font-semibold text-cream">
          Tu fanaticada
        </label>
        <select id="equipo" value={equipo} onChange={(e) => setEquipo(e.target.value)} className="ticket mt-1 min-h-12 w-full px-3 text-[17px] font-semibold text-ink">
          <option value="">Sin equipo</option>
          {EQUIPOS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nombre}
            </option>
          ))}
        </select>
        <button type="submit" disabled={ocupado} className="t-marquee mt-4 min-h-12 w-full rounded-xl bg-gold-bright text-[16px] text-ink shadow disabled:opacity-50">
          {ocupado ? "Guardando…" : "Guardar"}
        </button>
      </form>
      {mensaje && (
        <p role="status" className={`mt-3 text-[14px] font-semibold ${mensaje.tipo === "ok" ? "text-cream" : "text-strike"}`}>
          {mensaje.texto}
        </p>
      )}
      <button type="button" onClick={() => void salir()} className="mt-4 min-h-11 w-full text-[14px] font-semibold uppercase tracking-wider text-cream-dim">
        Salir de mi cuenta
      </button>
    </Caja>
  );
}
