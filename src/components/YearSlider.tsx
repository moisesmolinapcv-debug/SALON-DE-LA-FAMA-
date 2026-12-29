"use client";

import { useRef } from "react";

const THUMB = 32; // debe coincidir con --thumb en .year-range

/** Cinta de años estilo regla de museo: deslizador con marcas por década y una pelota como perilla. */
export function YearSlider({
  id,
  value,
  min,
  max,
  disabled,
  onChange,
}: {
  id: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (year: number) => void;
}) {
  const last = useRef(value);
  const span = max - min;
  const pos = (y: number) => `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${(y - min) / span})`;
  const decades: number[] = [];
  for (let y = Math.ceil(min / 10) * 10; y <= max; y += 10) decades.push(y);

  function set(y: number) {
    const next = Math.min(max, Math.max(min, y));
    if (Math.floor(next / 10) !== Math.floor(last.current / 10)) navigator.vibrate?.(8);
    last.current = next;
    onChange(next);
  }

  return (
    <div className={`year-ruler ${disabled ? "opacity-70" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => set(value - 1)}
          disabled={disabled || value <= min}
          aria-label="Un año antes"
          className="t-marquee grid h-12 w-12 place-items-center rounded-lg border-2 border-ink/40 text-2xl text-ink disabled:opacity-30"
        >
          −
        </button>
        <output htmlFor={id} className="t-marquee text-[44px] leading-none text-ink" aria-live="off">
          {value}
        </output>
        <button
          type="button"
          onClick={() => set(value + 1)}
          disabled={disabled || value >= max}
          aria-label="Un año después"
          className="t-marquee grid h-12 w-12 place-items-center rounded-lg border-2 border-ink/40 text-2xl text-ink disabled:opacity-30"
        >
          +
        </button>
      </div>

      <div className="relative mt-3 h-[72px]">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-full">
          {decades.map((y) => {
            const major = y % 50 === 0;
            return (
              <span key={y} className="absolute top-[34px] -translate-x-1/2" style={{ left: pos(y) }}>
                <span className={`block w-px bg-ink/60 ${major ? "h-5" : "h-3"}`} />
                {major && <span className="t-stat absolute left-1/2 top-6 -translate-x-1/2 text-[12px] font-bold text-ink/80">{y}</span>}
              </span>
            );
          })}
        </div>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          disabled={disabled}
          aria-label="Año del suceso"
          onChange={(e) => set(Number(e.target.value))}
          className="year-range absolute inset-x-0 top-0"
        />
      </div>
    </div>
  );
}
