import Image from "next/image";

/**
 * Regla de imagen oficial (v1.16, Victor): cada vez que se menciona a Parley (parley.la o parley.com.ve, es lo mismo)
 * se muestra este sticker en vez del nombre en texto. Se ajusta al tamaño de la letra que lo rodea.
 */
export function ParleySticker({ className = "" }: { className?: string }) {
  return (
    <Image
      src="/brand/parley-sticker.webp"
      alt="Parley"
      width={754}
      height={210}
      className={`inline-block h-[1.45em] w-auto align-[-0.4em] ${className}`}
    />
  );
}
