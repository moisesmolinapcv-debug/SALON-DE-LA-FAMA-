import type { Metadata } from "next";
import { PaginaLegal } from "@/components/PaginaLegal";
import { ParleySticker } from "@/components/ParleySticker";
import { URL_TERMINOS_PROMO } from "@/lib/premio";

export const metadata: Metadata = { title: "Reglas y premios · Salón de la Fama" };

export default function ReglasPage() {
  return (
    <PaginaLegal titulo="Reglas y premios">
      <p>Cada día hay un reto por modo, el mismo para todos. Aquí está cómo se puntúa, cómo se gana y cómo funciona el bono.</p>
      <section>
        <h2>Terminar y ganar</h2>
        <p>
          <strong>Terminar</strong> un reto (llegar al final, acertando o no) cuenta para tu racha y para el ranking. <strong>Ganar</strong> es
          cumplir el mínimo del modo: da derecho al bono del día. No hay puntos medios.
        </p>
      </section>
      <section>
        <h2>Cómo se puntúa y se gana cada modo</h2>
        <div className="space-y-4">
          <div className="rounded-xl border border-gold-deep/40 bg-navy-950/60 p-3">
            <h3 className="t-plaque text-[16px] font-bold text-gold-bright">1. El Millonario <span className="text-[13px] text-cream-dim">(hasta 15 carreras)</span></h3>
            <p className="mt-1 text-[14px] text-cream">
              <strong>⚾ Puntuación:</strong> Escalera de 15 preguntas de la LVBP. Cada acierto suma 1 carrera. Cuentas con 3 comodines y seguros en las preguntas 5 y 10. Con 3 outs termina tu turno y conservas las carreras de tu último seguro alcanzado.
            </p>
            <p className="mt-1 text-[14px] text-gold-bright">
              <strong>🏆 Para ganar el bono:</strong> Llega a 10 carreras o más (10 respuestas correctas).
            </p>
          </div>

          <div className="rounded-xl border border-gold-deep/40 bg-navy-950/60 p-3">
            <h3 className="t-plaque text-[16px] font-bold text-gold-bright">2. El Almanaque <span className="text-[13px] text-cream-dim">(hasta 15 carreras)</span></h3>
            <p className="mt-1 text-[14px] text-cream">
              <strong>⚾ Puntuación:</strong> 5 sucesos memorables con 90 segundos por jugada. Si aciertas el año exacto sumas 3 carreras; a 1 año de diferencia sumas 2; a 2 o 3 años sumas 1.
            </p>
            <p className="mt-1 text-[14px] text-gold-bright">
              <strong>🏆 Para ganar el bono:</strong> Suma 7 carreras o más de las 15 posibles.
            </p>
          </div>

          <div className="rounded-xl border border-gold-deep/40 bg-navy-950/60 p-3">
            <h3 className="t-plaque text-[16px] font-bold text-gold-bright">3. ¿Quién es el pelotero? <span className="text-[13px] text-cream-dim">(hasta 6 carreras)</span></h3>
            <p className="mt-1 text-[14px] text-cream">
              <strong>⚾ Puntuación:</strong> Hasta 6 pistas que se revelan una a una. Menos pistas usas, más carreras anotas: adivinar con 1 sola pista da 6 carreras; con 2 da 5; hasta 1 carrera con 6 pistas. 3 fallos son 3 outs.
            </p>
            <p className="mt-1 text-[14px] text-gold-bright">
              <strong>🏆 Para ganar el bono:</strong> Adivina el nombre del pelotero.
            </p>
          </div>

          <div className="rounded-xl border border-gold-deep/40 bg-navy-950/60 p-3">
            <h3 className="t-plaque text-[16px] font-bold text-gold-bright">4. Rosco del Diamante <span className="text-[13px] text-cream-dim">(hasta 26 carreras)</span></h3>
            <p className="mt-1 text-[14px] text-cream">
              <strong>⚾ Puntuación:</strong> Rosco de 26 letras en 200 segundos. Cada acierto sobre la LVBP suma 1 carrera. Puedes pasar con «¡Base por bolas!» y volver a intentar las pendientes.
            </p>
            <p className="mt-1 text-[14px] text-gold-bright">
              <strong>🏆 Para ganar el bono:</strong> Acierta 11 letras o más.
            </p>
          </div>

          <div className="rounded-xl border border-gold-deep/40 bg-navy-950/60 p-3">
            <h3 className="t-plaque text-[16px] font-bold text-gold-bright">5. Más o Menos <span className="text-[13px] text-cream-dim">(hasta 5 carreras)</span></h3>
            <p className="mt-1 text-[14px] text-cream">
              <strong>⚾ Puntuación:</strong> 5 duelos cara a cara comparando estadísticas de dos peloteros de la LVBP. Cada acierto suma 1 carrera. Al tercer fallo (3 outs) termina la partida.
            </p>
            <p className="mt-1 text-[14px] text-gold-bright">
              <strong>🏆 Para ganar el bono:</strong> Acierta 3 duelos o más de los 5.
            </p>
          </div>
        </div>
      </section>
      <section>
        <h2>El bono del día</h2>
        <ul>
          <li>Es un bono por día: el del primer modo que ganes. Los demás modos siguen sumando al ranking, pero no dan otro bono.</li>
          <li>Cada tipo de bono se gana una sola vez por cuenta. Hoy hay 5 tipos, así que el máximo es 5 bonos por cuenta. Cuando ganas, el bono se sortea entre los tipos que aún no tienes y con stock disponible; las cartas de mayor porcentaje son más raras y salen con menor probabilidad. Si ya los tienes todos, puedes seguir jugando por diversión: tus carreras siguen sumando a tu racha y al ranking.</li>
          <li>Necesitas una cuenta verificada (Google o correo confirmado) y un alias. Si ganas sin cuenta, entra el mismo día para reclamarlo: pasada la medianoche (hora de Venezuela) ya no cuenta.</li>
          <li>Solo cuentan los retos del día. El juego libre no da bono ni suman al ranking.</li>
          <li>El bono es un código de 5%, 10%, 15%, 20% o 25% extra para un abono en <ParleySticker />. Primero activa el código, después haz el abono.</li>
          <li>Si eres nuevo en <ParleySticker />, tu primer abono ya trae 100% de bono sin código: activa el nuestro antes del segundo abono.</li>
          <li>«Activar mi código» copia tu código y te lleva a la pantalla de <ParleySticker />. Activarlo es opcional y no compartimos tus datos personales.</li>
          <li>La promoción, sus requisitos y sus condiciones son de la empresa: lee sus <a className="underline" href={URL_TERMINOS_PROMO} target="_blank" rel="noopener noreferrer">términos y condiciones</a>.</li>
          <li>Cada bono tiene un ID (por ejemplo P-1A2B3C4D). Si algo falla, escríbenos con ese ID.</li>
        </ul>
      </section>
      <section>
        <h2>Ranking y desempate</h2>
        <ul>
          <li>El ranking semanal (lunes a domingo) suma las carreras de todos tus retos.</li>
          <li>Si hay empate, gana quien tardó menos tiempo en total; si persiste, quien terminó primero.</li>
        </ul>
      </section>
      <section>
        <h2>¿Una pregunta está mal?</h2>
        <p>Usa «¿Hay un error? Avísanos» en cada juego. Recibirás una referencia para seguir tu reporte.</p>
      </section>
    </PaginaLegal>
  );
}
