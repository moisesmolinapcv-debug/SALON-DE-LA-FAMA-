"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Entrada, Perfil } from "@/components/CuentaPanel";
import { ParleySticker } from "@/components/ParleySticker";
import { useCuenta } from "@/components/SyncCuenta";
import { hayServidor } from "@/lib/supabase";

/** Páginas que se pueden leer sin cuenta (las enlaza la propia pantalla de entrada). */
const ABIERTAS = ["/condiciones", "/privacidad", "/reglas"];

/**
 * Puerta de entrada (v1.18, Victor): la cuenta es obligatoria para jugar. La sesión queda guardada en el teléfono,
 * así que la pantalla solo aparece la primera vez o si la persona sale de su cuenta. Sin servidor configurado no hay puerta.
 */
export function PuertaEntrada({ children }: { children: React.ReactNode }) {
  const cuenta = useCuenta();
  const ruta = usePathname();
  if (!hayServidor || ABIERTAS.includes(ruta)) return <>{children}</>;
  if (cuenta.listo && cuenta.id && cuenta.alias) return <>{children}</>;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-10" style={{ paddingTop: "calc(var(--safe-top) + 24px)" }} aria-busy={!cuenta.listo}>
      <Image src="/brand/titulo.webp" alt="Salón de la Fama" width={800} height={151} preload sizes="(max-width: 412px) calc(100vw - 32px), 380px" className="mx-auto w-full max-w-[380px]" />
      <p className="t-plaque mt-2 text-center text-[12px] font-extrabold text-cream-dim">La trivia de la pelota venezolana</p>

      <div className="mt-8 flex-1">
        {!cuenta.listo ? (
          <p role="status" className="text-center text-[15px] text-cream-dim">
            Cargando…
          </p>
        ) : cuenta.id ? (
          <Perfil primeraVez />
        ) : (
          <Entrada obligatoria />
        )}
      </div>

      <footer className="mt-8 text-center text-[13px] text-cream-dim">
        <p>
          Disfruta la LVBP con{" "}
          <a href="https://parley.la" target="_blank" rel="noopener noreferrer">
            <ParleySticker />
          </a>
        </p>
        <p className="mt-3">
          <Link href="/condiciones" className="underline">
            Condiciones
          </Link>
          {" · "}
          <Link href="/privacidad" className="underline">
            Privacidad
          </Link>
          {" · "}
          <Link href="/reglas" className="underline">
            Reglas y premios
          </Link>
        </p>
      </footer>
    </main>
  );
}
