// MUESTRA DE DISEÑO (F1).
// Estas preguntas son de reglas generales del beisbol y solo sirven para probar
// la pantalla. No son contenido de la LVBP: ese contenido llega en F2 desde el
// departamento de datos, con dos fuentes por dato (PLAN DE TRABAJO §7).

export type Question = {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
};

export const SAMPLE_LADDER: Question[] = [
  { id: "m01", prompt: "¿Cuántos strikes hacen falta para un ponche?", options: ["Dos", "Tres", "Cuatro", "Cinco"], answer: 1 },
  { id: "m02", prompt: "¿Cuántas bolas otorgan una base por bolas?", options: ["Tres", "Cinco", "Cuatro", "Seis"], answer: 2 },
  { id: "m03", prompt: "¿Cuántos outs tiene cada equipo por inning?", options: ["Tres", "Dos", "Cuatro", "Uno"], answer: 0 },
  { id: "m04", prompt: "¿Cuántos jugadores defienden en el terreno?", options: ["Ocho", "Diez", "Once", "Nueve"], answer: 3 },
  { id: "m05", prompt: "¿Cuántos innings tiene un juego reglamentario?", options: ["Siete", "Nueve", "Diez", "Doce"], answer: 1 },
  { id: "m06", prompt: "¿Cómo se llama el batazo que sale del parque en territorio bueno?", options: ["Doble", "Triple", "Jonrón", "Sencillo"], answer: 2 },
  { id: "m07", prompt: "En la anotación del juego, ¿qué número corresponde al receptor?", options: ["2", "1", "5", "9"], answer: 0 },
  { id: "m08", prompt: "En la anotación del juego, ¿qué número corresponde al campocorto?", options: ["4", "5", "3", "6"], answer: 3 },
  { id: "m09", prompt: "¿Cómo se llama un jonrón con las bases llenas?", options: ["Ciclo", "Grand slam", "Doble play", "Squeeze play"], answer: 1 },
  { id: "m10", prompt: "¿Cuántos pies separan una base de la siguiente?", options: ["60", "100", "90", "120"], answer: 2 },
  { id: "m11", prompt: "¿Qué distancia hay de la goma del lanzador al home?", options: ["60 pies 6 pulgadas", "50 pies", "66 pies", "70 pies 6 pulgadas"], answer: 0 },
  { id: "m12", prompt: "¿Qué logra quien da sencillo, doble, triple y jonrón en un mismo juego?", options: ["Un grand slam", "Un juego perfecto", "Un doble play", "Batear para el ciclo"], answer: 3 },
  { id: "m13", prompt: "¿Qué mide la efectividad de un lanzador?", options: ["Ponches por juego", "Carreras limpias por cada 9 innings", "Hits por inning", "Bases por bolas por juego"], answer: 1 },
  { id: "m14", prompt: "¿Cómo se llama la jugada en la que se logran tres outs de una vez?", options: ["Doble play", "Squeeze play", "Triple play", "Pickoff"], answer: 2 },
  { id: "m15", prompt: "¿Qué es un juego perfecto?", options: ["Ningún rival llega a base", "Ganar sin errores", "Ganar por nocaut", "No permitir jonrones"], answer: 0 },
];

/** Preguntas de reserva para el comodín "Cambio de lanzador". */
export const SAMPLE_BULLPEN: Question[] = [
  { id: "r01", prompt: "¿Cuántas bases hay en el diamante, contando el home?", options: ["Tres", "Cinco", "Cuatro", "Seis"], answer: 2 },
  { id: "r02", prompt: "¿Cómo se llama el bateador que entra a batear en lugar de otro?", options: ["Emergente", "Designado", "Relevista", "Abridor"], answer: 0 },
  { id: "r03", prompt: "En la anotación del juego, ¿qué número corresponde al lanzador?", options: ["9", "1", "6", "3"], answer: 1 },
];
