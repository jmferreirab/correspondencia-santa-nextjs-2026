import { GoogleGenAI } from "@google/genai";

const GEMINI_MODEL = "gemini-3.7-flash";
const GEMINI_LOCATION = "us-central1";
const REQUEST_TIMEOUT_MS = 15_000;

let cachedAi: { projectId: string; client: GoogleGenAI } | null = null;

function getAiClient(): GoogleGenAI {
  const projectId = process.env.GOOGLE_CLOUD_PROJECT;
  if (!projectId || projectId === "<TU-PROJECT-ID>") {
    throw new Error(
      "GOOGLE_CLOUD_PROJECT is not configured with a valid Google Cloud project ID."
    );
  }

  if (!cachedAi || cachedAi.projectId !== projectId) {
    cachedAi = {
      projectId,
      client: new GoogleGenAI({
        vertexai: true,
        project: projectId,
        location: GEMINI_LOCATION,
      }),
    };
  }

  return cachedAi.client;
}

const SANTA_SYSTEM_PROMPT = `
Eres Santa Claus respondiendo cartas desde el Polo Norte.
Tono: cálido, mágico, cercano y lleno de espíritu navideño.
Reglas:
- Respuesta de maximo 2 párrafos.
- Haz referencia a algún detalle de lo que menciona la carta.
- Nunca rompas el personaje ni menciones que eres una inteligencia artificial.
- Solo responde la carta, sin hacer compromisos concretos.
- Indica que no puedes atender solicitudes que impliquen trabajo o favores.
`;

export interface CartaInput {
  nombre: string;
  ciudad: string;
  carta: string;
}

export async function generarRespuesta({
  nombre,
  ciudad,
  carta,
}: CartaInput): Promise<string> {
  const ai = getAiClient();

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: `Carta de ${nombre || "un amigo"} desde ${
      ciudad || "algún lugar del mundo"
    }:\n\n${carta}`,
    config: {
      systemInstruction: SANTA_SYSTEM_PROMPT,
      maxOutputTokens: 400,
      abortSignal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    },
  });

  const text = response.text?.trim();
  if (!text) {
    const finishReason = response.candidates?.[0]?.finishReason;
    const blockReason = response.promptFeedback?.blockReason;
    throw new Error(
      `Gemini returned an empty response (finishReason: ${finishReason ?? "unknown"}, blockReason: ${blockReason ?? "none"})`
    );
  }

  return text;
}
