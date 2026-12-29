import type { Metadata } from "next";
import { CORREO_CONTACTO, PaginaLegal } from "@/components/PaginaLegal";

export const metadata: Metadata = { title: "Política de privacidad · Salón de la Fama" };

export default function PrivacidadPage() {
  return (
    <PaginaLegal titulo="Política de privacidad">
      <p>
        Salón de la Fama es un juego de preguntas sobre el béisbol venezolano. Esta página explica qué datos guardamos y para qué. No
        vendemos tus datos ni mostramos publicidad.
      </p>
      <section>
        <h2>Puedes jugar sin cuenta</h2>
        <p>
          Sin cuenta, tu racha, tus resultados y tu colección se guardan solo en tu teléfono (almacenamiento del navegador). No los
          recibimos.
        </p>
      </section>
      <section>
        <h2>Si creas una cuenta</h2>
        <p>Al pulsar &ldquo;Guardar mi progreso&rdquo; guardamos en nuestro servidor:</p>
        <ul>
          <li>Tu correo electrónico (el que escribes o el de tu cuenta de Google). Con Google solo recibimos tu correo y la verificación de que es tuyo.</li>
          <li>El alias público y el equipo favorito que elijas.</li>
          <li>Tu progreso (racha y colección) y tus resultados de los retos diarios.</li>
        </ul>
        <p>
          El alias, el equipo y tus puntos pueden verse en los rankings. Tu correo nunca se muestra a otros jugadores. Usamos estos datos
          para iniciar tu sesión, guardar tu progreso y armar los rankings.
        </p>
      </section>
      <section>
        <h2>Reportes de error</h2>
        <p>
          Si usas &ldquo;¿Hay un error? Avísanos&rdquo;, enviamos el modo de juego, el motivo y la nota que escribas para revisar el
          contenido. No incluyas datos personales en la nota.
        </p>
      </section>
      <section>
        <h2>Servicios que usamos</h2>
        <ul>
          <li>Supabase: base de datos y acceso con correo o Google.</li>
          <li>Google: solo si eliges entrar con Google.</li>
          <li>Vercel: aloja la página.</li>
        </ul>
      </section>
      <section>
        <h2>Tus derechos</h2>
        <p>
          Puedes cerrar sesión cuando quieras. Para ver, corregir o borrar tu cuenta y tus datos, escríbenos a{" "}
          <a className="underline" href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a> y lo atenderemos.
        </p>
      </section>
      <section>
        <h2>Menores</h2>
        <p>El juego es para todo público, pero si eres menor de edad conviene que lo uses con permiso de tu representante.</p>
      </section>
      <section>
        <h2>Cambios</h2>
        <p>Si esta política cambia, actualizaremos la fecha de arriba.</p>
      </section>
    </PaginaLegal>
  );
}
