import type { ModeId } from "@/lib/modes";

// Íconos propios de cada sala, dibujados a mano en SVG (sin recursos de terceros).
export function ModeGlyph({ id, className }: { id: ModeId; className?: string }) {
  const common = {
    viewBox: "0 0 64 64",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 3.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };
  switch (id) {
    case "millonario":
      return (
        <svg {...common}>
          <path d="M14 56V8M50 56V8M14 18h36M14 30h36M14 42h36M14 54h36" />
          <path d="M32 2l2.4 4.8 5.3.8-3.8 3.7.9 5.3L32 14.1l-4.8 2.5.9-5.3-3.8-3.7 5.3-.8z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "almanaque":
      return (
        <svg {...common}>
          <rect x="8" y="12" width="48" height="44" rx="5" />
          <path d="M8 24h48M20 6v12M44 6v12" />
          <text x="32" y="49" textAnchor="middle" fontSize="20" fill="currentColor" stroke="none" fontWeight="700">?</text>
        </svg>
      );
    case "quien-es":
      return (
        <svg {...common}>
          <circle cx="32" cy="22" r="11" />
          <path d="M12 58c2-12 10-18 20-18s18 6 20 18" />
          <path d="M28 18c0-3 2-5 4-5s4 1.6 4 4c0 3-4 3-4 6M32 28v.5" strokeWidth="2.6" />
        </svg>
      );
    case "rosco":
      return (
        <svg {...common}>
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <circle key={i} cx={32 + Math.cos(a) * 22} cy={32 + Math.sin(a) * 22} r="4.2" fill={i % 3 === 0 ? "currentColor" : "none"} />;
          })}
          <text x="32" y="39" textAnchor="middle" fontSize="18" fill="currentColor" stroke="none" fontWeight="700">A</text>
        </svg>
      );
    case "mas-o-menos":
      return (
        <svg {...common}>
          <path d="M20 52V14M10 24l10-10 10 10M44 12v38M34 40l10 10 10-10" />
        </svg>
      );
  }
}
