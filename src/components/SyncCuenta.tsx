"use client";

import { useEffect } from "react";
import { empujarProgreso, iniciarCuenta, publicarHoy, refrescarCuenta, leerEstadoCuenta, suscribirCuenta, estadoInicialCuenta } from "@/lib/cuenta";
import { useSyncExternalStore } from "react";
import { useStored, useStoredJoined } from "@/lib/daily-store";
import { dailyKey } from "@/lib/daily";
import { CLAVE_PROGRESO, MODOS_DEL_DIA } from "@/lib/progreso";
import { enviarPendientes } from "@/lib/reportes";

export function useCuenta() {
  return useSyncExternalStore(suscribirCuenta, leerEstadoCuenta, () => estadoInicialCuenta);
}

/** Sin pantalla: arranca la sesión, sube el progreso cuando cambia y envía lo pendiente. */
export function SyncCuenta() {
  const cuenta = useCuenta();
  const progreso = useStored(CLAVE_PROGRESO);
  // Cambia cuando se termina un reto de hoy: dispara el envío al ranking
  // La fecha se lee tras montar: en el servidor no hay "hoy" estable
  const hoy = useSyncExternalStore(() => () => {}, dailyKey, () => "");
  const retosHoy = useStoredJoined(MODOS_DEL_DIA.map((m) => `sdlf:${m}:${hoy}`));

  useEffect(() => {
    iniciarCuenta();
    void enviarPendientes();
  }, []);

  // Al volver a la app o recuperar la red se vuelve a mirar la nube
  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === "visible") void refrescarCuenta();
    };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("online", alVolver);
    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("online", alVolver);
    };
  }, []);

  useEffect(() => {
    if (!cuenta.id) return;
    const t = setTimeout(() => void empujarProgreso(), 1500);
    return () => clearTimeout(t);
  }, [cuenta.id, progreso]);

  useEffect(() => {
    if (!cuenta.id || !cuenta.alias) return;
    void publicarHoy();
  }, [cuenta.id, cuenta.alias, retosHoy]);

  return null;
}
