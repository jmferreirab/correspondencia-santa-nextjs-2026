export interface RegistroCarta {
  id: string;
  nombre: string;
  ciudad: string;
  carta: string;
  respuesta: string;
  creadaEn: string;
}

const MAX_CARTAS_RECIENTES = 30;

const globalForStore = globalThis as typeof globalThis & {
  __santaCartasStore?: RegistroCarta[];
};

function getStore(): RegistroCarta[] {
  if (!globalForStore.__santaCartasStore) {
    globalForStore.__santaCartasStore = [];
  }
  return globalForStore.__santaCartasStore;
}

export function agregarCarta(
  datos: Omit<RegistroCarta, "id" | "creadaEn">
): RegistroCarta {
  const nuevoRegistro: RegistroCarta = {
    ...datos,
    id: crypto.randomUUID(),
    creadaEn: new Date().toISOString(),
  };

  const store = getStore();
  store.unshift(nuevoRegistro);

  if (store.length > MAX_CARTAS_RECIENTES) {
    store.length = MAX_CARTAS_RECIENTES;
  }

  return nuevoRegistro;
}

export function obtenerCartasRecientes(): RegistroCarta[] {
  return [...getStore()];
}
