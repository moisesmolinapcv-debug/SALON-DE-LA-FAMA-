"use client";

import { useEffect } from "react";

/** Da de alta (o, con NEXT_PUBLIC_SIN_SW=1, de baja) el service worker de la pantalla «sin conexión». Solo en producción. */
export function RegistrarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    if (process.env.NEXT_PUBLIC_SIN_SW === "1") {
      void navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => void r.unregister()));
      if ("caches" in window) void caches.keys().then((ks) => ks.filter((k) => k.startsWith("sdlf-")).forEach((k) => void caches.delete(k)));
      return;
    }
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // sin service worker la app funciona igual; solo falta la pantalla de «sin conexión»
    });
  }, []);
  return null;
}
