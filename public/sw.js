// Service worker de Salón de la Fama (PLAN v1.31, nivel A: arranque seguro).
// Hace UNA sola cosa: si se abre la app sin conexión, muestra una pantalla clara de «sin conexión» en vez del error del navegador.
// A propósito NO guarda páginas, datos ni respuestas de Supabase: así nunca puede quedar pegada una versión vieja del juego,
// un ranking viejo o un bono viejo, y no abre ninguna puerta para jugar sin conexión.
// Para apagarlo: publicar con NEXT_PUBLIC_SIN_SW=1 (la app lo da de baja y borra su caché) o reemplazar este archivo por uno vacío.
const CACHE = "sdlf-sin-conexion-1";
const PRECARGA = ["/offline.html", "/brand/titulo.webp"];

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECARGA)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  const pedido = evento.request;
  if (pedido.method !== "GET") return;
  // Aperturas de página: si no hay red, la pantalla de «sin conexión»
  if (pedido.mode === "navigate") {
    evento.respondWith(fetch(pedido).catch(async () => (await caches.match("/offline.html")) ?? Response.error()));
    return;
  }
  // El título de esa pantalla: primero la red (nunca queda una imagen vieja) y, sin red, la guardada
  if (new URL(pedido.url).pathname === "/brand/titulo.webp") {
    evento.respondWith(fetch(pedido).catch(async () => (await caches.match(pedido)) ?? Response.error()));
  }
  // Todo lo demás (Supabase, scripts, datos) sigue su camino normal, sin pasar por aquí
});
