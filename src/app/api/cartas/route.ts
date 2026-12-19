import { NextResponse } from "next/server";
import { obtenerCartasRecientes } from "@/lib/firestore";
import type { CartaReciente } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const registros = await obtenerCartasRecientes();
    const cartas: CartaReciente[] = registros.map(
      ({ id, nombre, ciudad, respuesta, createdAt }) => ({
        id,
        nombre,
        ciudad,
        respuesta,
        createdAt,
      })
    );

    return NextResponse.json({ cartas });
  } catch (error) {
    console.error("Error leyendo cartas recientes de Firestore:", error);
    return NextResponse.json(
      { error: "No pudimos abrir el buzón de cartas recientes." },
      { status: 500 }
    );
  }
}
