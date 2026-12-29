"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { type MotionValue, useMotionValue, useReducedMotion } from "motion/react";

// Movimiento por giroscopio para las cartas del lobby (corrección 3 de Victor).
// Android entrega la orientación sin permiso; iOS exige un botón que pide permiso una vez.

type OrientationCtor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<"granted" | "denied"> };
type Tilt = { gx: MotionValue<number>; gy: MotionValue<number> };

const TiltContext = createContext<Tilt | null>(null);
export const useTilt = () => useContext(TiltContext);

const KEY = "sdlf:movimiento";
const clamp = (v: number) => Math.min(1, Math.max(0, v));

const noop = () => () => {};
const supportsSensor = () => typeof window !== "undefined" && "DeviceOrientationEvent" in window && window.matchMedia("(pointer: coarse)").matches;

function read() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
function write(v: string) {
  try {
    localStorage.setItem(KEY, v);
  } catch {}
}

export function TiltProvider({ children }: { children: React.ReactNode }) {
  const gx = useMotionValue(0.5);
  const gy = useMotionValue(0.5);
  const reduced = useReducedMotion();
  const supported = useSyncExternalStore(noop, supportsSensor, () => false) && !reduced;
  const needsPermission = supported && typeof (DeviceOrientationEvent as OrientationCtor).requestPermission === "function";
  const [pref, setPref] = useState<string | null>(read); // decisión guardada del usuario
  // Android arranca solo (a menos que el usuario lo haya apagado); iOS espera el botón
  const on = supported && (pref === "on" || (pref === null && !needsPermission));

  useEffect(() => {
    if (!on) {
      gx.set(0.5);
      gy.set(0.5);
      return;
    }
    // Mientras se desliza el scroll el giroscopio no mueve las cartas: cada cuadro cuenta para que el desplazamiento sea fluido
    let ultimoScroll = -Infinity;
    const alDesplazar = () => {
      ultimoScroll = performance.now();
    };
    const handler = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null || performance.now() - ultimoScroll < 160) return;
      gx.set(clamp(e.gamma / 40 + 0.5)); // izquierda-derecha: ±20°
      gy.set(clamp((e.beta - 45) / 40 + 0.5)); // teléfono sostenido a ~45°
    };
    window.addEventListener("deviceorientation", handler);
    window.addEventListener("scroll", alDesplazar, { passive: true });
    return () => {
      window.removeEventListener("deviceorientation", handler);
      window.removeEventListener("scroll", alDesplazar);
    };
  }, [on, gx, gy]);

  const toggle = useCallback(async () => {
    if (on) {
      setPref("off");
      write("off");
      return;
    }
    const ctor = DeviceOrientationEvent as OrientationCtor;
    if (ctor.requestPermission) {
      try {
        if ((await ctor.requestPermission()) !== "granted") return;
      } catch {
        return;
      }
    }
    write("on");
    setPref("on");
  }, [on]);

  const value = useMemo(() => ({ gx, gy }), [gx, gy]);

  return (
    <TiltContext.Provider value={value}>
      {supported && (
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={toggle}
            aria-pressed={on}
            className="t-plaque rounded-full border border-gold/50 bg-navy-800 px-4 py-2 text-[13px] font-extrabold text-gold-bright"
          >
            {on ? "Movimiento activado" : "Activar movimiento"}
          </button>
        </div>
      )}
      {children}
    </TiltContext.Provider>
  );
}
