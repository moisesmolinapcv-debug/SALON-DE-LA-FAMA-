// Cuenta del jugador (F4b): entrada por correo o Google, alias, equipo, progreso y resultados en Supabase.
// Todo es opcional: sin servidor configurado o sin sesión, la app juega igual con el guardado del teléfono.
import { avisarCambios, leerJson, saveDaily } from "@/lib/daily-store";
import { entregarDatosA } from "@/lib/datos-locales";
import { asegurarEdicionActual } from "@/lib/edicion";
import { dailyKey } from "@/lib/daily";
import { CLAVE_PROGRESO, MODOS_DEL_DIA, conLibres, conSobreAbierto, fusionarProgreso, leerProgreso, libresDeTexto } from "@/lib/progreso";
import { detalleParaNube, resultadoDesdeNube, type FilaNube, type ResultadoGuardado } from "@/lib/retos-nube";
import { ALIAS_VALIDO, getSupabase } from "@/lib/supabase";

export type EstadoCuenta = { listo: boolean; id: string | null; correo: string | null; alias: string | null; equipo: string | null; errorAcceso?: string | null; retosListos?: boolean };

let estado: EstadoCuenta = { listo: false, id: null, correo: null, alias: null, equipo: null };
const oyentes = new Set<() => void>();
const poner = (c: Partial<EstadoCuenta>) => {
  estado = { ...estado, ...c };
  oyentes.forEach((l) => l());
};
export const suscribirCuenta = (cb: () => void) => {
  oyentes.add(cb);
  return () => oyentes.delete(cb);
};
export const leerEstadoCuenta = () => estado;
export const estadoInicialCuenta: EstadoCuenta = { listo: false, id: null, correo: null, alias: null, equipo: null };

const leerLocal = (clave: string) => {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
};

let iniciada = false;
/** Engancha la sesión de Supabase una sola vez por pestaña. */
export function iniciarCuenta() {
  if (asegurarEdicionActual()) avisarCambios();
  if (iniciada) return;
  iniciada = true;
  const sb = getSupabase();
  if (!sb) {
    poner({ listo: true, retosListos: true });
    return;
  }
  const fallo = leerFalloDeAcceso();
  if (fallo) poner({ errorAcceso: fallo });
  void sb.auth.getSession().then(({ data }) => alCambiarSesion(data.session?.user.id ?? null, data.session?.user.email ?? null));
  // Dentro del aviso de Supabase no se hacen llamadas: se programan para después
  sb.auth.onAuthStateChange((_evento, sesion) => {
    setTimeout(() => void alCambiarSesion(sesion?.user.id ?? null, sesion?.user.email ?? null), 0);
  });
}

/** Si Google o el enlace del correo devolvieron un error, viene en la dirección. Lo leemos y la limpiamos. */
function leerFalloDeAcceso(): string | null {
  try {
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
    const detalle = hash.get("error_description") ?? url.searchParams.get("error_description");
    const codigo = hash.get("error_code") ?? url.searchParams.get("error_code") ?? hash.get("error") ?? url.searchParams.get("error");
    if (!detalle && !codigo) return null;
    ["error", "error_code", "error_description"].forEach((k) => url.searchParams.delete(k));
    history.replaceState(null, "", url.pathname + url.search);
    // Mensaje propio: el texto de la dirección lo puede escribir cualquiera, así que no se muestra tal cual
    return /expired|invalid|denied/i.test(`${codigo} ${detalle}`) ? "El enlace venció o ya se usó. Pide uno nuevo." : "No pudimos completar la entrada. Intenta de nuevo.";
  } catch {
    return null;
  }
}

let cargando: string | null = null; // cuenta cuyo perfil se está trayendo ahora
let perfilAlDia: string | null = null; // cuenta cuyo perfil ya se trajo bien

async function alCambiarSesion(id: string | null, correo: string | null) {
  const sb = getSupabase();
  if (!sb || !id) {
    cargando = perfilAlDia = null;
    poner({ listo: true, id: null, correo: null, alias: null, equipo: null, retosListos: true });
    return;
  }
  // La sesión avisa varias veces (al iniciar, al renovar la clave...): la misma cuenta no se carga dos veces
  if (id === cargando || id === perfilAlDia) return;
  cargando = id;
  // Antes de mostrar nada: si el teléfono lo usaba otra cuenta, sus datos se guardan aparte y se cargan los de esta
  if (entregarDatosA(id)) avisarCambios();
  poner({ id, correo, retosListos: false });
  const { data, error } = await sb.from("perfiles").select("alias, equipo").eq("id", id).maybeSingle();
  if (estado.id !== id) return; // mientras tanto entró otra cuenta
  cargando = null;
  if (error) {
    // Sin conexión: se conserva el último perfil conocido para no pedir el alias otra vez
    const guardado = leerLocal(`sdlf:perfil:${id}`);
    let previo: { alias?: string | null; equipo?: string | null } | null = null;
    try {
      previo = guardado ? JSON.parse(guardado) : null;
    } catch {}
    poner({ listo: true, alias: previo?.alias ?? null, equipo: previo?.equipo ?? null, retosListos: true });
    return;
  }
  try {
    localStorage.setItem(`sdlf:perfil:${id}`, JSON.stringify({ alias: data?.alias ?? null, equipo: data?.equipo ?? null }));
  } catch {}
  perfilAlDia = id;
  poner({ listo: true, alias: data?.alias ?? null, equipo: data?.equipo ?? null });
  // Los retos que la cuenta ya jugó hoy en otro dispositivo se traen antes de dejar jugar: así no se juega dos veces
  // y se unen el progreso y las partidas libres de la cuenta con las de este teléfono (si la red tarda, se sigue sin esperar)
  await Promise.race([Promise.all([traerResultadosDeHoy(), empujarProgreso()]), new Promise((fin) => setTimeout(fin, ESPERA_RETOS_MS))]);
  if (estado.id === id) poner({ retosListos: true });
  ultimoRefresco = Date.now();
  await publicarHoy();
}

/**
 * Trae el progreso de la cuenta, lo une con el del teléfono y guarda el resultado en los dos lados.
 * Siempre une antes de subir: así lo que otro teléfono añadió nunca se pisa, y si la lectura falla no se sube nada.
 */
export async function empujarProgreso() {
  if (asegurarEdicionActual()) avisarCambios();
  const sb = getSupabase();
  const id = estado.id;
  if (!sb || !id || perfilAlDia !== id) return; // hasta traer el perfil no se sube: el progreso vacío no debe pisar el de la nube
  const { data, error } = await sb.from("progreso").select("datos").eq("user_id", id).maybeSingle();
  if (error || estado.id !== id) return;
  const guardado = leerProgreso(leerLocal(CLAVE_PROGRESO));
  // Lo que este teléfono recordaba por su cuenta (sobre abierto, partidas libres) se suma al progreso para que viaje a la nube
  const dia = dailyKey();
  let local = guardado;
  if (leerLocal(`sdlf:sobre:${dia}`) !== null) local = conSobreAbierto(local, dia);
  local = conLibres(local, dia, libresDeTexto(leerLocal(`sdlf:millonario-libre:${dia}`)));
  const unido = fusionarProgreso(local, leerProgreso(data ? JSON.stringify(data.datos) : null));
  if (JSON.stringify(unido) !== JSON.stringify(guardado)) saveDaily(CLAVE_PROGRESO, unido);
  await sb.from("progreso").upsert({ user_id: id, datos: unido, actualizado_en: new Date().toISOString() });
}

const ENTRE_REFRESCOS_MS = 5000; // volver a la app dispara varios avisos seguidos: se atiende uno
let ultimoRefresco = 0;

/** Al volver a la app o recuperar la red se mira de nuevo la nube: lo hecho en otro dispositivo aparece sin recargar. */
export async function refrescarCuenta() {
  const sb = getSupabase();
  const id = estado.id;
  if (!sb || !id || perfilAlDia !== id || Date.now() - ultimoRefresco < ENTRE_REFRESCOS_MS) return;
  ultimoRefresco = Date.now();
  try {
    await Promise.all([refrescarPerfil(id), traerResultadosDeHoy(), empujarProgreso()]);
    await publicarHoy();
  } catch {
    // sin conexión: se vuelve a intentar la próxima vez que se regrese
  }
}

/** Alias y fanaticada de la cuenta, por si se cambiaron en otro dispositivo. */
async function refrescarPerfil(id: string) {
  const sb = getSupabase();
  if (!sb) return;
  const { data, error } = await sb.from("perfiles").select("alias, equipo").eq("id", id).maybeSingle();
  if (error || !data || estado.id !== id) return;
  if (data.alias === estado.alias && data.equipo === estado.equipo) return;
  try {
    localStorage.setItem(`sdlf:perfil:${id}`, JSON.stringify({ alias: data.alias ?? null, equipo: data.equipo ?? null }));
  } catch {}
  poner({ alias: data.alias ?? null, equipo: data.equipo ?? null });
}

const ESPERA_RETOS_MS = 4000; // sin conexión o con red lenta no se bloquea el juego: se juega y el servidor se queda con el primer envío
/** Marca de un resultado ya enviado: "2" = el servidor también tiene el resumen de la carta final. */
const marcaEnviado = (modo: string, dia: string) => `sdlf:enviado:${modo}:${dia}`;

/** Trae los resultados de hoy de la cuenta y deja este dispositivo igual que la nube (ver `resultadoDesdeNube`). */
export async function traerResultadosDeHoy() {
  const sb = getSupabase();
  const id = estado.id;
  if (!sb || !id) return;
  const dia = dailyKey();
  let r = await sb.from("resultados").select("modo, carreras, segundos, creado_en, detalle").eq("dia", dia);
  // Antes de la migración 0007 la columna "detalle" no existe: se pide sin ella
  if (r.error) r = (await sb.from("resultados").select("modo, carreras, segundos, creado_en").eq("dia", dia)) as typeof r;
  if (r.error || !Array.isArray(r.data) || estado.id !== id) return;
  for (const f of r.data as FilaNube[]) {
    if (!(MODOS_DEL_DIA as readonly string[]).includes(f.modo) || !Number.isFinite(Number(f.carreras))) continue;
    const clave = `sdlf:${f.modo}:${dia}`;
    const nuevo = resultadoDesdeNube({ ...f, carreras: Number(f.carreras) }, leerJson<ResultadoGuardado>(leerLocal(clave)));
    if (nuevo) saveDaily(clave, nuevo);
    // Con resumen en la nube (o sin nada que subir) no hace falta reenviarlo
    if (f.detalle || nuevo?.desdeNube) {
      try {
        localStorage.setItem(marcaEnviado(f.modo, dia), "2");
      } catch {}
    }
  }
}

/** Envía al ranking los resultados de hoy que todavía no se enviaron, con el resumen de la carta final (requiere sesión y alias). */
export async function publicarHoy() {
  if (asegurarEdicionActual()) avisarCambios();
  const sb = getSupabase();
  if (!sb || !estado.id || !estado.alias) return;
  const dia = dailyKey();
  for (const modo of MODOS_DEL_DIA) {
    const marca = marcaEnviado(modo, dia);
    const guardado = leerLocal(`sdlf:${modo}:${dia}`);
    if (!guardado || leerLocal(marca) === "2") continue;
    try {
      const dato = JSON.parse(guardado) as { runs?: unknown; segundos?: unknown; sinDetalle?: unknown };
      const runs = Number(dato.runs);
      if (!Number.isFinite(runs) || dato.sinDetalle) continue; // lo que vino de la nube sin resumen ya está allá
      const segundos = Number(dato.segundos);
      const args = {
        p_modo: modo,
        p_dia: dia,
        p_carreras: Math.round(runs),
        p_segundos: Number.isFinite(segundos) && segundos > 0 ? Math.round(segundos) : null,
      };
      let { error } = await sb.rpc("enviar_resultado", { ...args, p_detalle: detalleParaNube(modo, dato) });
      let conResumen = !error;
      // Servidor sin la migración 0007: se envía como antes, sin el resumen
      if (error && /p_detalle|PGRST202|Could not find/i.test(`${error.code ?? ""} ${error.message}`)) {
        ({ error } = await sb.rpc("enviar_resultado", args));
        conResumen = false;
      }
      if (!error) localStorage.setItem(marca, conResumen ? "2" : "1");
    } catch {
      // se reintenta en la próxima oportunidad
    }
  }
}

/** «completo»: la cuenta ya tiene todos los tipos de bono. «agotado_para_ti»: quedan bonos, pero no de los que le faltan (PLAN v1.45). */
export type RespuestaPremio = { estado: "otorgado" | "ya_tenia_otro" | "no_gano" | "sin_resultado" | "agotado" | "completo" | "agotado_para_ti" | "error"; modo?: string; premio?: string; carta?: number; porcentaje?: number; codigo?: string; tiposTotal?: number };

/** Pide el bono de hoy para el modo ganado. El servidor decide: un solo bono por día, el del primer modo ganado. */
export async function reclamarPremio(modo: string): Promise<RespuestaPremio> {
  const sb = getSupabase();
  if (!sb || !estado.id) return { estado: "error" };
  await publicarHoy();
  const { data, error } = await sb.rpc("reclamar_premio", { p_modo: modo, p_dia: dailyKey() });
  if (error || !data || typeof data !== "object") return { estado: "error" };
  const d = data as { estado?: string; modo?: string; premio?: string; carta?: number; porcentaje?: number; codigo?: string; tipos_total?: number };
  const validos = ["otorgado", "ya_tenia_otro", "no_gano", "sin_resultado", "agotado", "completo", "agotado_para_ti"];
  const tiposTotal = Number.isInteger(d.tipos_total) && Number(d.tipos_total) > 0 ? Number(d.tipos_total) : undefined;
  return validos.includes(d.estado ?? "") ? { estado: d.estado as RespuestaPremio["estado"], modo: d.modo, premio: d.premio, carta: d.carta, porcentaje: d.porcentaje, codigo: d.codigo, tiposTotal } : { estado: "error" };
}

export async function enviarEnlaceCorreo(correo: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return "El servidor no está disponible.";
  const { error } = await sb.auth.signInWithOtp({ email: correo.trim(), options: { emailRedirectTo: `${window.location.origin}/perfil` } });
  if (!error) return null;
  return /rate|seconds|límite|limit/i.test(error.message) ? "Pediste demasiados enlaces. Espera unos minutos e intenta de nuevo." : "No se pudo enviar el correo. Revisa la dirección e intenta de nuevo.";
}

export async function entrarConGoogle(): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return "El servidor no está disponible.";
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/perfil` } });
  return error ? "No se pudo abrir Google. Intenta de nuevo." : null;
}

export async function salir() {
  await getSupabase()?.auth.signOut();
}

/** Guarda alias y equipo. Devuelve un mensaje de error en español o null si salió bien. */
export async function guardarPerfil(alias: string, equipo: string | null): Promise<string | null> {
  const sb = getSupabase();
  if (!sb || !estado.id) return "Primero entra con tu cuenta.";
  const limpio = alias.trim().replace(/\s+/g, " ");
  if (!ALIAS_VALIDO.test(limpio)) return "El alias debe tener de 3 a 16 caracteres: letras, números, espacio, punto, guion o guion bajo.";
  const { error } = await sb.from("perfiles").upsert({ id: estado.id, alias: limpio, equipo, actualizado_en: new Date().toISOString() });
  if (error) return error.code === "23505" ? "Ese alias ya lo usa otra persona. Prueba con otro." : "No se pudo guardar. Intenta de nuevo.";
  poner({ alias: limpio, equipo });
  await publicarHoy();
  return null;
}

export type FilaRanking = { posicion: number; alias?: string; equipo: string | null; carreras?: number; retos?: number; jugadores?: number; promedio?: number };

export async function cargarRanking(tipo: "diario" | "semanal" | "fanaticadas", modo?: string): Promise<FilaRanking[] | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const dia = dailyKey();
  const { data, error } =
    tipo === "diario" ? await sb.rpc("ranking_diario", { p_modo: modo, p_dia: dia }) : tipo === "semanal" ? await sb.rpc("ranking_semanal", { p_dia: dia }) : await sb.rpc("ranking_fanaticadas", { p_dia: dia });
  if (error || !Array.isArray(data)) return null;
  return data.map((f: Record<string, unknown>) => ({
    posicion: Number(f.posicion),
    alias: typeof f.alias === "string" ? f.alias : undefined,
    equipo: typeof f.equipo === "string" ? f.equipo : null,
    carreras: f.carreras === undefined ? undefined : Number(f.carreras),
    retos: f.retos === undefined ? undefined : Number(f.retos),
    jugadores: f.jugadores === undefined ? undefined : Number(f.jugadores),
    promedio: f.promedio === undefined ? undefined : Number(f.promedio),
  }));
}

// ─── Ligas privadas (PLAN v1.9) ──────────────────────────────────────────────
export type Liga = { id: string; nombre: string; codigo: string; miembros: number; soyDueno: boolean };

export const MAX_LIGAS_POR_JUGADOR = 3;
export const MAX_JUGADORES_POR_LIGA = 10;

const MENSAJES_LIGA: Record<string, string> = {
  limite: `Ya estás en ${MAX_LIGAS_POR_JUGADOR} ligas, el máximo. Sal de una para unirte a otra.`,
  llena: `Esa liga ya tiene ${MAX_JUGADORES_POR_LIGA} jugadores.`,
  no_existe: "No existe una liga con ese código. Revisa que esté bien escrito.",
};

/** Mis ligas, o null si no se pudo cargar. */
export async function cargarMisLigas(): Promise<Liga[] | null> {
  const sb = getSupabase();
  if (!sb || !estado.id) return null;
  const { data, error } = await sb.rpc("mis_ligas");
  if (error || !Array.isArray(data)) return null;
  return data.map((f: Record<string, unknown>) => ({ id: String(f.id), nombre: String(f.nombre), codigo: String(f.codigo), miembros: Number(f.miembros), soyDueno: f.soy_dueno === true }));
}

/** Crea una liga. Devuelve un mensaje de error en español o null si salió bien. */
export async function crearLiga(nombre: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb || !estado.id) return "Primero entra con tu cuenta.";
  const { data, error } = await sb.rpc("crear_liga", { p_nombre: nombre });
  if (error) return /3 a 24/.test(error.message) ? "El nombre debe tener de 3 a 24 caracteres." : "No se pudo crear la liga. Intenta de nuevo.";
  const estadoLiga = (data as { estado?: string } | null)?.estado ?? "";
  return estadoLiga === "creada" ? null : (MENSAJES_LIGA[estadoLiga] ?? "No se pudo crear la liga. Intenta de nuevo.");
}

/** Entra a una liga con su código. Devuelve un mensaje de error en español o null si salió bien. */
export async function unirseALiga(codigo: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb || !estado.id) return "Primero entra con tu cuenta.";
  const { data, error } = await sb.rpc("unirse_liga", { p_codigo: codigo });
  if (error) return "No se pudo entrar a la liga. Intenta de nuevo.";
  const estadoLiga = (data as { estado?: string } | null)?.estado ?? "";
  if (estadoLiga === "unido" || estadoLiga === "ya_estaba") return null;
  return MENSAJES_LIGA[estadoLiga] ?? "No se pudo entrar a la liga. Intenta de nuevo.";
}

export async function rankingDeLiga(id: string): Promise<FilaRanking[] | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("ranking_liga", { p_liga: id, p_dia: dailyKey() });
  if (error || !Array.isArray(data)) return null;
  return data.map((f: Record<string, unknown>) => ({
    posicion: Number(f.posicion),
    alias: typeof f.alias === "string" ? f.alias : undefined,
    equipo: typeof f.equipo === "string" ? f.equipo : null,
    carreras: Number(f.carreras),
    retos: Number(f.retos),
  }));
}

export async function salirDeLiga(id: string): Promise<boolean> {
  const { error } = (await getSupabase()?.rpc("salir_liga", { p_liga: id })) ?? { error: true };
  return !error;
}

export async function renombrarLiga(id: string, nombre: string): Promise<boolean> {
  const { data, error } = (await getSupabase()?.rpc("renombrar_liga", { p_liga: id, p_nombre: nombre })) ?? { data: false, error: true };
  return !error && data === true;
}

export async function expulsarDeLiga(id: string, alias: string): Promise<boolean> {
  const { data, error } = (await getSupabase()?.rpc("expulsar_de_liga", { p_liga: id, p_alias: alias })) ?? { data: false, error: true };
  return !error && data === true;
}
