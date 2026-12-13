import { NextResponse, connection } from "next/server";
import { generarRespuesta } from "@/lib/santa";
import { agregarCarta, obtenerCartasRecientes } from "@/lib/store";

const MAX_LARGO_CARTA = 500;
const MAX_LARGO_CAMPO_CORTO = 100;

interface PayloadCarta {
  nombre?: unknown;
  ciudad?: unknown;
  carta?: unknown;
}

export async function GET() {
  await connection();
  return NextResponse.json({
    cartas: obtenerCartasRecientes(),
  });
}

export async function POST(request: Request) {
  let body: PayloadCarta;

  try {
    body = (await request.json()) as PayloadCarta;
  } catch {
    return NextResponse.json(
      { error: "El formato de la solicitud no es válido." },
      { status: 400 }
    );
  }

  const nombre = typeof body.nombre === "string" ? body.nombre.trim() : "";
  const ciudad = typeof body.ciudad === "string" ? body.ciudad.trim() : "";
  const carta = typeof body.carta === "string" ? body.carta.trim() : "";

  if (!nombre || !ciudad || !carta) {
    return NextResponse.json(
      {
        error:
          "Por favor completa tu nombre, tu ciudad y tu carta para Santa.",
      },
      { status: 400 }
    );
  }

  if (nombre.length > MAX_LARGO_CAMPO_CORTO) {
    return NextResponse.json(
      { error: `El nombre no puede superar los ${MAX_LARGO_CAMPO_CORTO} caracteres.` },
      { status: 400 }
    );
  }

  if (ciudad.length > MAX_LARGO_CAMPO_CORTO) {
    return NextResponse.json(
      { error: `La ciudad no puede superar los ${MAX_LARGO_CAMPO_CORTO} caracteres.` },
      { status: 400 }
    );
  }

  if (carta.length > MAX_LARGO_CARTA) {
    return NextResponse.json(
      {
        error: `Tu carta no puede superar los ${MAX_LARGO_CARTA} caracteres.`,
      },
      { status: 400 }
    );
  }

  const respuesta = await generarRespuesta({ nombre, ciudad, carta });
  const registro = agregarCarta({
    nombre,
    ciudad,
    carta,
    respuesta,
  });

  return NextResponse.json(
    {
      carta: registro,
      respuesta,
    },
    { status: 201 }
  );
}
