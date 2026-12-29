/** Contenido de una de las cuatro pantallas principales. El deslizamiento y la barra inferior viven en NavegacionPrincipal. */
export function Pantalla({ className, style, children }: { className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return (
    <main className={className} style={style}>
      {children}
    </main>
  );
}
