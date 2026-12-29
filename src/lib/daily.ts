// Reto diario: cambia a las 00:00 hora de Venezuela, UTC-4 (PLAN DE TRABAJO §3.1)

const VET_OFFSET_MS = -4 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Clave del reto del día en hora de Venezuela, formato AAAA-MM-DD. */
export function dailyKey(now: Date = new Date()): string {
  return new Date(now.getTime() + VET_OFFSET_MS).toISOString().slice(0, 10);
}

/** Milisegundos que faltan para el próximo reto. */
export function msUntilNextDaily(now: Date = new Date()): number {
  const vet = now.getTime() + VET_OFFSET_MS;
  return DAY_MS - (((vet % DAY_MS) + DAY_MS) % DAY_MS);
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

const DAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** "jueves 15 de octubre" para la fecha del reto en hora de Venezuela. */
export function dailyLabel(now: Date = new Date()): string {
  const vet = new Date(now.getTime() + VET_OFFSET_MS);
  return `${DAYS[vet.getUTCDay()]} ${vet.getUTCDate()} de ${MONTHS[vet.getUTCMonth()]}`;
}
