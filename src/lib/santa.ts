export interface CartaInput {
  nombre: string;
  ciudad: string;
  carta: string;
}

type PlantillaSanta = (datos: {
  nombre: string;
  ciudad: string;
  extracto: string;
}) => string;

const PLANTILLAS_SANTA: PlantillaSanta[] = [
  ({ nombre, ciudad, extracto }) =>
    `Querido/a ${nombre}, ¡jo, jo, jo! Muchas gracias por enviarme tu carta desde ${ciudad}. ` +
    `Esta mañana, mientras tomaba un chocolate caliente junto a la chimenea del Polo Norte, ` +
    `leí con mucha alegría tus palabras ("${extracto}"). ` +
    `Los elfos ya están revisando tu mensaje en el taller de juguetes y Rodolfo el Reno ` +
    `ensaya con su nariz brillante para guiar el trineo sin falta hacia ${ciudad}. ` +
    `Sigue compartiendo tu bondad y tu espíritu navideño. ¡Nos vemos muy pronto bajo las estrellas!`,

  ({ nombre, ciudad, extracto }) =>
    `¡Feliz Navidad, ${nombre}! Acabo de recibir tu hermosa carta llegada desde ${ciudad} ` +
    `y quiero agradecerte de corazón por tomarte el tiempo de escribirme ("${extracto}"). ` +
    `Aquí en el Polo Norte todo es movimiento: los elfos envuelven sorpresas entre risas y villancicos, ` +
    `y Rodolfo ya está preparando al resto de los renos para enganchar el trineo mágico. ` +
    `Anotaré con mucho cariño tu visita en mi gran lista dorada rumbo a ${ciudad}.`,

  ({ nombre, ciudad, extracto }) =>
    `Estimado/a ${nombre} de ${ciudad}: ¡qué emoción abrir nuestro buzón mágico y encontrar tu carta! ` +
    `Te agradezco muchísimo por tus palabras ("${extracto}"). ` +
    `En cuanto leí tu mensaje, se lo conté a los elfos del taller de carpintería y pintura, ` +
    `quienes aplaudieron encantados. Mientras tanto, Rodolfo revisa el mapa estelar para que nuestro trineo ` +
    `vuele directo y seguro sobre los cielos de ${ciudad} en Nochebuena. ¡Un abrazo enorme del Polo Norte!`,

  ({ nombre, ciudad, extracto }) =>
    `¡Hola, ${nombre}! Desde las tierras nevadas del Polo Norte te envío un saludo gigante hasta ${ciudad}. ` +
    `Muchas gracias por tu carta tan especial ("${extracto}"). ` +
    `Los elfos han guardado tu mensaje en el archivo oficial de deseos cumplidos, ` +
    `y Rodolfo ya pule sus cascabeles junto al trineo para la gran noche. ` +
    `Deseo que la paz, la alegría y la magia de esta Navidad iluminen cada rincón de tu hogar en ${ciudad}.`,
];

function crearExtracto(carta: string): string {
  const limpia = carta.replace(/\s+/g, " ").trim();
  if (limpia.length <= 75) {
    return limpia;
  }
  return `${limpia.slice(0, 72).trimEnd()}...`;
}

function seleccionarIndice(datos: CartaInput): number {
  const semilla = `${datos.nombre}:${datos.ciudad}:${datos.carta.length}:${Date.now()}`;
  let hash = 0;
  for (let i = 0; i < semilla.length; i += 1) {
    hash = (hash * 31 + semilla.charCodeAt(i)) >>> 0;
  }
  return hash % PLANTILLAS_SANTA.length;
}

/**
 * Genera la respuesta navideña de Santa a partir de los datos de la carta.
 *
 * Para integrar un modelo de IA en el futuro, basta con reemplazar el cuerpo
 * de esta función por la llamada asíncrona al proveedor de IA deseado,
 * manteniendo la misma firma y tipo de retorno `Promise<string>`.
 */
export async function generarRespuesta({
  nombre,
  ciudad,
  carta,
}: CartaInput): Promise<string> {
  const nombreLimpio = nombre.trim();
  const ciudadLimpia = ciudad.trim();
  const extracto = crearExtracto(carta);

  const indice = seleccionarIndice({
    nombre: nombreLimpio,
    ciudad: ciudadLimpia,
    carta,
  });

  return PLANTILLAS_SANTA[indice]({
    nombre: nombreLimpio,
    ciudad: ciudadLimpia,
    extracto,
  });
}
