import { NextResponse, connection } from "next/server";
import { obtenerCartasRecientes, guardarCarta } from "@/lib/firestore";
import { generarRespuesta } from "@/lib/santa-ai";
import { withSpan } from "@/lib/tracing";
import type { Carta } from "@/lib/types";
import { validarCampos } from "@/lib/validation";

async function parsePayload(
  request: Request
): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return null;
    }
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function GET() {
  await connection();
  const cartas = await withSpan("carta.list", () => obtenerCartasRecientes());
  return NextResponse.json({ cartas });
}

export async function POST(request: Request) {
  try {
    const payload = await withSpan("carta.parse_payload", () =>
      parsePayload(request)
    );
    if (!payload) {
      return NextResponse.json(
        { error: "El formato de la solicitud no es válido." },
        { status: 400 }
      );
    }

    const validacion = validarCampos(payload);
    if (!validacion.ok) {
      return NextResponse.json({ error: validacion.error }, { status: 400 });
    }

    const { nombre, ciudad, carta } = validacion.data;
    const respuesta = await generarRespuesta({ nombre, ciudad, carta });

    let id = crypto.randomUUID();
    try {
      id = await withSpan("carta.store", () =>
        guardarCarta({
          nombre,
          ciudad,
          carta,
          respuesta,
        })
      );
    } catch (error) {
      console.error("No se pudo guardar la carta en Firestore:", error);
    }

    const registro: Carta = {
      id,
      nombre,
      ciudad,
      carta,
      respuesta,
      createdAt: new Date().toISOString(),
    };

    return NextResponse.json(
      {
        carta: registro,
        respuesta,
      },
      { status: 201 }
    );
  } catch (error) {
    const details =
      error instanceof Error
        ? {
            name: error.name,
            message: error.message,
            status: "status" in error ? error.status : undefined,
            stack: error.stack,
          }
        : error;
    console.error("Error generando respuesta de Santa:", details);
    return NextResponse.json(
      {
        error:
          "Santa está alimentando a los renos en este momento, intenta de nuevo en unos segundos.",
      },
      { status: 500 }
    );
  }
}
