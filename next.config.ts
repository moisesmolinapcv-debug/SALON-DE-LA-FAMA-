import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Las imágenes de marca en public/brand/ ya son WebP optimizados (25-81 KB); evita consumo innecesario de cuota.
  images: {
    unoptimized: true,
  },
  // Cabeceras de seguridad. La CSP se limita a lo que no depende de scripts en línea de Next: no se puede embeber la app en otra página,
  // ni cambiar su base, ni enviar formularios a otro sitio. Los sensores de movimiento se permiten solo a la propia app (cartas con giroscopio).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), accelerometer=(self), gyroscope=(self)" },
        ],
      },
      // El service worker y su página nunca se guardan en caché: una versión nueva debe llegar siempre
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      { source: "/offline.html", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
