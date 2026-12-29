"use client";

import { useSyncExternalStore } from "react";
import { dailyLabel, formatCountdown, msUntilNextDaily } from "@/lib/daily";

// Reloj compartido de 1 segundo; en el servidor no hay hora (null) para evitar desajustes.
function subscribe(cb: () => void) {
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
}
const nowSecond = () => Math.floor(Date.now() / 1000);
const serverNow = () => null;

function useNow(): Date | null {
  const s = useSyncExternalStore(subscribe, nowSecond, serverNow);
  return s === null ? null : new Date(s * 1000);
}

export function Countdown() {
  const now = useNow();
  return <span className="t-stat tabular-nums">{now ? formatCountdown(msUntilNextDaily(now)) : "--:--:--"}</span>;
}

export function DailyLabel() {
  const now = useNow();
  return <span>{now ? dailyLabel(now) : " "}</span>;
}
