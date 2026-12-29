export function StarRule({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-gold" aria-hidden={!label}>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/70" />
      <span className="text-sm">★</span>
      {label && <span className="t-plaque text-[13px] font-extrabold text-gold-bright">{label}</span>}
      {label && <span className="text-sm">★</span>}
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/70" />
    </div>
  );
}
