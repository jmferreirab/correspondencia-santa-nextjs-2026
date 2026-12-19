import {
  FieldValue,
  Firestore,
  Timestamp,
} from "@google-cloud/firestore";
import type { Carta } from "@/lib/types";

let dbInstance: Firestore | undefined;

function getFirestore(): Firestore {
  dbInstance ??= new Firestore({
    projectId:
      process.env.GOOGLE_CLOUD_PROJECT || undefined,
  });
  return dbInstance;
}

export async function guardarCarta(
  datos: Omit<Carta, "id" | "createdAt">
): Promise<string> {
  const document = await getFirestore().collection("cartas").add({
    ...datos,
    createdAt: FieldValue.serverTimestamp(),
  });

  return document.id;
}

export async function obtenerCartasRecientes(): Promise<Carta[]> {
  const snapshot = await getFirestore()
    .collection("cartas")
    .orderBy("createdAt", "desc")
    .limit(20)
    .get();

  return snapshot.docs.map((document) => {
    const data = document.data();
    const createdAt = data.createdAt;

    return {
      id: document.id,
      nombre: typeof data.nombre === "string" ? data.nombre : "",
      ciudad: typeof data.ciudad === "string" ? data.ciudad : "",
      carta: typeof data.carta === "string" ? data.carta : "",
      respuesta: typeof data.respuesta === "string" ? data.respuesta : "",
      createdAt:
        createdAt instanceof Timestamp ? createdAt.toDate().toISOString() : null,
    };
  });
}
