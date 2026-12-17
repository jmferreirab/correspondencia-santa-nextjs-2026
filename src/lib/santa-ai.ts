import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { getCloudTraceLogFields, withSpan } from "@/lib/tracing";
import type { CartaInput } from "@/lib/types";

const GEMINI_MODEL = "gemini-3.8-flash";
const GEMINI_LOCATION = "global";
const REQUEST_TIMEOUT_MS = 200_000;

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
Answer letters sent to the North Pole as Santa Claus would.
Tone: warm, magical, personal, and full of Christmas spirit.
Rules:
- Responses must be no longer than two short paragraphs.
- Include a reference to a specific detail mentioned in the letter.
- Never break character or reveal that you are an artificial intelligence.
- Respond only to the letter, without making any concrete promises.
- Do not offer explanations for your responses or your limitations.
`;

export async function generarRespuesta({
  nombre,
  ciudad,
  carta,
}: CartaInput): Promise<string> {
  return withSpan(
    "santa.generate_response",
    async (span) => {
      const ai = await withSpan("santa.get_ai_client", () => getAiClient());

      const response = await withSpan(
        "santa.gemini_generate_content",
        () =>
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: `Carta de ${nombre || "un amigo"} desde ${
              ciudad || "algún lugar del mundo"
            }:\n\n${carta}`,
            config: {
              candidateCount: 1,
              systemInstruction: SANTA_SYSTEM_PROMPT,
              maxOutputTokens: 2024,
              thinkingConfig: {
                thinkingLevel: ThinkingLevel.LOW,
                includeThoughts: true,
              },
              abortSignal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            },
          }),
        {
          "gen_ai.system": "google_vertex_ai",
          "gen_ai.request.model": GEMINI_MODEL,
          "gen_ai.request.location": GEMINI_LOCATION,
        }
      );

      if (process.env.DEBUG || process.env.NODE_ENV === "development") {
        const thoughts = response.candidates?.[0]?.content?.parts
          ?.filter((part) => part.thought && part.text)
          .map((part) => part.text)
          .join("\n");

        console.log(
          JSON.stringify({
            severity: "DEBUG",
            message: "Model response",
            ...getCloudTraceLogFields(),
            response,
            text: response.text,
            ...(thoughts ? { santaThinking: thoughts } : {}),
          })
        );
      }

      const finishReason = response.candidates?.[0]?.finishReason;
      if (finishReason) {
        span.setAttribute("gen_ai.response.finish_reason", finishReason);
      }
      if (finishReason === "MAX_TOKENS") {
        console.warn("Gemini response truncated due to MAX_TOKENS.");
      }

      const text = response.text?.trim();
      if (!text) {
        const blockReason = response.promptFeedback?.blockReason;
        throw new Error(
          `Gemini returned an empty response (finishReason: ${
            finishReason ?? "unknown"
          }, blockReason: ${blockReason ?? "none"})`
        );
      }

      return text;
    },
    {
      "santa.letter_length": carta.length,
    }
  );
}
