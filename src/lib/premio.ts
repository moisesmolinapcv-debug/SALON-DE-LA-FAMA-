// Reglas de "ganar" y del bono diario (PLAN v1.8, decisiones de Victor del 17/10/2026).
// Terminar un reto cuenta para racha y ranking; ganarlo (cumplir el umbral) da derecho al bono del día.

export const MODOS_PREMIO = ["millonario", "almanaque", "quien-es", "rosco", "mas-o-menos"] as const;
export type ModoPremio = (typeof MODOS_PREMIO)[number];

/** Carreras mínimas para ganar cada modo. Los mismos números viven en el servidor (tabla umbrales). */
export const UMBRAL_GANAR: Record<ModoPremio, number> = {
  millonario: 10,
  almanaque: 7,
  "quien-es": 1,
  rosco: 11,
  "mas-o-menos": 3,
};

/** Máximo de carreras de cada modo; el Rosco depende de sus letras (una carrera por letra). */
export const MAX_CARRERAS: Record<ModoPremio, number> = {
  millonario: 15,
  almanaque: 15,
  "quien-es": 6,
  rosco: 26,
  "mas-o-menos": 5,
};

export const NOMBRE_MODO: Record<ModoPremio, string> = {
  millonario: "El Millonario",
  almanaque: "El Almanaque",
  "quien-es": "¿Quién es el pelotero?",
  rosco: "Rosco del Diamante",
  "mas-o-menos": "Más o Menos",
};

/** Cómo se gana cada modo, en palabras para el jugador. */
export const COMO_GANAR: Record<ModoPremio, string> = {
  millonario: "Llega a 10 carreras o más (10 respuestas correctas).",
  almanaque: "Suma 7 carreras o más de las 15 posibles.",
  "quien-es": "Adivina el nombre del pelotero.",
  rosco: "Acierta 11 letras o más.",
  "mas-o-menos": "Acierta 3 duelos o más de los 5.",
};

export const esModoPremio = (m: string): m is ModoPremio => (MODOS_PREMIO as readonly string[]).includes(m);

export const ganoModo = (modo: string, carreras: number) => esModoPremio(modo) && carreras >= UMBRAL_GANAR[modo];

/** Términos y condiciones de la promoción: son los de la empresa (Parley). */
export const URL_TERMINOS_PROMO = "https://parley.la/empresa#terminos";

/** Enlaces oficiales de Parley (los entregó Victor, 17/10/2026). */
export const URL_ACTIVAR_CODIGO = "https://parley.la/promo-code/add";
export const URL_ACTIVAR_CODIGO_MOVIL = "https://m.parley.la/add_promo_code.php";
export const URL_DESCARGA_APP = "https://play.google.com/store/apps/details?id=com.pcv.ve.parley";

/**
 * Video «Cómo usarlo» (lo entregó Victor, 20/10/2026): vive en Cloudflare Stream y se ve dentro de la app, sin mandar al
 * jugador a YouTube. Es vertical (9:16).
 */
const STREAM = "https://customer-vufcxovs1ziilhs0.cloudflarestream.com/c97461db1660223069e21ee1bbd2f4d3";
export const VIDEO_COMO_USARLO = {
  portada: `${STREAM}/thumbnails/thumbnail.jpg?height=600`,
  reproductor: `${STREAM}/iframe?autoplay=true&poster=${encodeURIComponent(`${STREAM}/thumbnails/thumbnail.jpg?height=600`)}`,
};

/** Texto corto del ID que ve el jugador: P- y los primeros 8 caracteres del identificador. */
export const idCorto = (uuid: string) => `P-${uuid.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
