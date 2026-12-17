import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { NodeSDK, type NodeSDKConfiguration } from "@opentelemetry/sdk-node";
import { GoogleAuth } from "google-auth-library";

type TraceExporter = NodeSDKConfiguration["traceExporter"];
type ExportedSpan = Parameters<TraceExporter["export"]>[0][number];

const SERVICE_NAME = "correspondencia-santa";

function formatHrTimeMs(
  start: [number, number],
  end: [number, number]
): string {
  const durationMs =
    (end[0] - start[0]) * 1000 + (end[1] - start[1]) / 1_000_000;
  return durationMs.toFixed(1);
}

/**
 * Lightweight zero-Docker exporter for local `next dev` that prints one
 * readable line per finished span.
 */
function createDevConsoleExporter(): TraceExporter {
  return {
    export(spans: ExportedSpan[], resultCallback) {
      for (const span of spans) {
        const ctx = span.spanContext();
        const durationMs = formatHrTimeMs(span.startTime, span.endTime);
        const parent = span.parentSpanContext?.spanId
          ? ` parent=${span.parentSpanContext.spanId}`
          : "";
        const status =
          span.status.code === 2
            ? ` ERROR(${span.status.message ?? "unknown"})`
            : "";
        console.log(
          `[otel] ${span.name} ${durationMs}ms trace=${ctx.traceId} span=${ctx.spanId}${parent}${status}`
        );
      }
      resultCallback({ code: 0 });
    },
    async shutdown() {},
  };
}

function createCloudTelemetryExporter(): TraceExporter {
  const auth = new GoogleAuth({
    scopes: "https://www.googleapis.com/auth/cloud-platform",
  });

  return new OTLPTraceExporter({
    url: "https://telemetry.googleapis.com/v1/traces",
    headers: async (): Promise<Record<string, string>> => {
      const client = await auth.getClient();
      const { token } = await client.getAccessToken();
      return token ? { authorization: `Bearer ${token}` } : {};
    },
  });
}

function selectTraceExporter(): TraceExporter {
  // If an explicit OTLP endpoint is configured (e.g. local Jaeger later), use it.
  if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
    return new OTLPTraceExporter();
  }

  if (process.env.NODE_ENV === "production") {
    return createCloudTelemetryExporter();
  }

  return createDevConsoleExporter();
}

const globalForOtel = globalThis as typeof globalThis & {
  __otelSdkStarted?: boolean;
};

if (!globalForOtel.__otelSdkStarted) {
  globalForOtel.__otelSdkStarted = true;

  const projectId = process.env.GOOGLE_CLOUD_PROJECT;
  const sdk = new NodeSDK({
    serviceName: SERVICE_NAME,
    ...(projectId
      ? { resource: resourceFromAttributes({ "gcp.project_id": projectId }) }
      : {}),
    traceExporter: selectTraceExporter(),
    instrumentations: [
      getNodeAutoInstrumentations({
        // Avoid noisy filesystem spans during Next.js compilation/HMR.
        "@opentelemetry/instrumentation-fs": { enabled: false },
      }),
    ],
  });

  sdk.start();

  process.once("SIGTERM", () => {
    void sdk.shutdown();
  });
}
