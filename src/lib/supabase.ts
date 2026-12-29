// Cliente de Supabase (F4b). Si faltan las variables de entorno la app sigue funcionando sin cuentas.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let cliente: SupabaseClient | null | undefined;

/** Cliente único del navegador, o null si no hay servidor configurado. */
export function getSupabase(): SupabaseClient | null {
  if (cliente !== undefined) return cliente;
  cliente = URL && CLAVE && typeof window !== "undefined" ? createClient(URL, CLAVE, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
  return cliente;
}

export const hayServidor = Boolean(URL && CLAVE);

export const EQUIPOS = [
  { id: "aguilas", nombre: "Águilas del Zulia" },
  { id: "bravos", nombre: "Bravos de Margarita" },
  { id: "caribes", nombre: "Caribes de Anzoátegui" },
  { id: "cardenales", nombre: "Cardenales de Lara" },
  { id: "leones", nombre: "Leones del Caracas" },
  { id: "magallanes", nombre: "Navegantes del Magallanes" },
  { id: "tigres", nombre: "Tigres de Aragua" },
  { id: "tiburones", nombre: "Tiburones de La Guaira" },
] as const;

export const nombreEquipo = (id: string | null | undefined) => EQUIPOS.find((e) => e.id === id)?.nombre ?? "";

/** Mismo patrón que la tabla perfiles: de 3 a 16 letras, números, espacio, punto, guion o guion bajo. */
export const ALIAS_VALIDO = /^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_. -]{3,16}$/;
