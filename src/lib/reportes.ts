// Reportes de errores de los jugadores (PLAN v1.4, corrección 6.1).
// El reporte se guarda primero en el teléfono y se envía a Supabase cuando hay servidor (F4b);
// si el envío falla, queda en la cola y se reintenta. Allí lo revisa el Master.

export type Motivo = "dato-incorrecto" | "respuesta-dudosa" | "texto-confuso" | "otro";

export const MOTIVOS: { id: Motivo; label: string }[] = [
  { id: "dato-incorrecto", label: "El dato es incorrecto" },
  { id: "respuesta-dudosa", label: "Otra respuesta también sería válida" },
  { id: "texto-confuso", label: "La pregunta está confusa o mal escrita" },
  { id: "otro", label: "Otro problema" },
];

export type Reporte = {
  modo: string;
  item: string; // id de la pregunta, suceso, pelotero o duelo
  motivo: Motivo;
  nota: string;
  fecha: string; // ISO
  ref?: string; // referencia corta que ve el jugador para reclamos
};

import { getSupabase } from "@/lib/supabase";

const KEY = "sdlf:reportes";

function leerCola(): Reporte[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    // Solo pasan los reportes completos: un elemento dañado no debe frenar el envío de los demás
    return Array.isArray(v) ? v.filter((r): r is Reporte => !!r && typeof r.modo === "string" && typeof r.item === "string" && typeof r.motivo === "string" && typeof r.nota === "string" && typeof r.fecha === "string") : [];
  } catch {
    return [];
  }
}

/** Guarda el reporte en el teléfono. Devuelve su referencia, o null si el navegador no deja guardar. */
export function encolarReporte(r: Omit<Reporte, "fecha" | "ref">): string | null {
  try {
    const cola = leerCola();
    const ref = `R-${Date.now().toString(36).toUpperCase().slice(-6)}${Math.floor(Math.random() * 36).toString(36).toUpperCase()}`;
    cola.push({ ...r, nota: r.nota.trim().slice(0, 280), fecha: new Date().toISOString(), ref });
    localStorage.setItem(KEY, JSON.stringify(cola.slice(-50)));
    void enviarPendientes();
    return ref;
  } catch {
    return null;
  }
}

let enviando = false;

/** Sube la cola de reportes a Supabase; los que salen bien se quitan del teléfono. */
export async function enviarPendientes() {
  const sb = getSupabase();
  if (!sb || enviando) return;
  enviando = true;
  try {
    const cola = leerCola();
    const fallidos: Reporte[] = [];
    for (const r of cola) {
      const { error } = await sb.from("reportes").insert({ modo: r.modo, item: r.item, motivo: r.motivo, nota: r.nota || null, ref: r.ref ?? null });
      if (error) fallidos.push(r);
    }
    // Los reportes escritos mientras se enviaba se conservan
    const actual = leerCola().slice(cola.length);
    localStorage.setItem(KEY, JSON.stringify([...fallidos, ...actual].slice(-50)));
  } catch {
    // sin conexión: se reintenta la próxima vez
  } finally {
    enviando = false;
  }
}
