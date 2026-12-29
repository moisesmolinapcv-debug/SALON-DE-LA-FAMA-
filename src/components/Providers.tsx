"use client";

import { MotionConfig } from "motion/react";
import { PuertaEntrada } from "@/components/PuertaEntrada";
import { RegistrarSW } from "@/components/RegistrarSW";
import { SyncCuenta } from "@/components/SyncCuenta";
import { asegurarEdicionActual } from "@/lib/edicion";

if (typeof window !== "undefined") asegurarEdicionActual();

// Respeta la preferencia del sistema de reducir animaciones.
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <SyncCuenta />
      <RegistrarSW />
      <PuertaEntrada>{children}</PuertaEntrada>
    </MotionConfig>
  );
}
