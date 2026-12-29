import type { Metadata } from "next";
import { CORREO_CONTACTO, PaginaLegal } from "@/components/PaginaLegal";

export const metadata: Metadata = { title: "Condiciones del servicio · Salón de la Fama" };

export default function CondicionesPage() {
  return (
    <PaginaLegal titulo="Condiciones del servicio">
      <p>Al usar Salón de la Fama aceptas estas condiciones. Son sencillas: juega limpio y diviértete.</p>
      <section>
        <h2>Qué es</h2>
        <p>
          Un juego gratuito de preguntas sobre la Liga Venezolana de Béisbol Profesional (LVBP). Es un proyecto de aficionados y no
          tiene relación oficial con la LVBP, sus equipos ni ninguna otra organización.
        </p>
      </section>
      <section>
        <h2>Juego limpio</h2>
        <ul>
          <li>Un solo reto por modo cada día; el juego libre no cuenta para el ranking.</li>
          <li>No uses trampas, programas automáticos ni errores del sistema para alterar los rankings.</li>
          <li>Tu alias no puede ser ofensivo ni hacerse pasar por otra persona. Podemos cambiarlo o quitarlo del ranking.</li>
        </ul>
      </section>
      <section>
        <h2>Contenido</h2>
        <p>
          Las preguntas se revisan con fuentes, pero pueden tener errores. Si encuentras uno, avísanos desde el juego. Los nombres de
          equipos y jugadores se usan solo para fines informativos y educativos; no usamos logotipos oficiales.
        </p>
      </section>
      <section>
        <h2>Tu cuenta</h2>
        <p>
          Puedes jugar sin cuenta. Si creas una, eres responsable de tu correo de acceso. Podemos suspender cuentas que incumplan estas
          condiciones.
        </p>
      </section>
      <section>
        <h2>Sin garantías</h2>
        <p>
          El servicio se ofrece tal como está y puede cambiar o interrumpirse. No nos hacemos responsables de pérdidas por su uso.
        </p>
      </section>
      <section>
        <h2>Contacto</h2>
        <p>
          Dudas o reclamos:{" "}
          <a className="underline" href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a>. Más sobre tus datos en la{" "}
          <a className="underline" href="/privacidad">política de privacidad</a>.
        </p>
      </section>
    </PaginaLegal>
  );
}
