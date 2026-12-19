export interface Carta {
  id: string;
  nombre: string;
  ciudad: string;
  carta: string;
  respuesta: string;
  createdAt: string | null;
}

export type CartaInput = Pick<Carta, "nombre" | "ciudad" | "carta">;
export type CartaReciente = Pick<
  Carta,
  "id" | "nombre" | "ciudad" | "respuesta" | "createdAt"
>;
