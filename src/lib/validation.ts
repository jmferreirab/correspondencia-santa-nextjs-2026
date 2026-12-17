import type { CartaInput } from "@/lib/types";

const MAX_LARGO_CARTA = 500;
const MAX_LARGO_CAMPO_CORTO = 100;

export type ResultadoValidacion =
  | { ok: true; data: CartaInput }
  | { ok: false; error: string };

const REGLAS_CAMPOS = [
  {
    campo: "nombre",
    max: MAX_LARGO_CAMPO_CORTO,
    error: `El nombre no puede superar los ${MAX_LARGO_CAMPO_CORTO} caracteres.`,
  },
  {
    campo: "ciudad",
    max: MAX_LARGO_CAMPO_CORTO,
    error: `La ciudad no puede superar los ${MAX_LARGO_CAMPO_CORTO} caracteres.`,
  },
  {
    campo: "carta",
    max: MAX_LARGO_CARTA,
    error: `Tu carta no puede superar los ${MAX_LARGO_CARTA} caracteres.`,
  },
] as const;

export function validarCampos(
  payload: Record<string, unknown>
): ResultadoValidacion {
  const datos: CartaInput = {
    nombre: typeof payload.nombre === "string" ? payload.nombre.trim() : "",
    ciudad: typeof payload.ciudad === "string" ? payload.ciudad.trim() : "",
    carta: typeof payload.carta === "string" ? payload.carta.trim() : "",
  };

  if (!datos.nombre || !datos.ciudad || !datos.carta) {
    return {
      ok: false,
      error: "Por favor completa tu nombre, tu ciudad y tu carta para Santa.",
    };
  }

  for (const regla of REGLAS_CAMPOS) {
    if (datos[regla.campo].length > regla.max) {
      return { ok: false, error: regla.error };
    }
  }

  return { ok: true, data: datos };
}
