import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { NodeSDK, type NodeSDKConfiguration } from "@opentelemetry/sdk-node";
import { GoogleAuth } from "google-auth-library";

type TraceExporter = NodeSDKConfiguration["traceExporter"];
type ExportedSpan = Parameters<TraceExporter["export"]>[0][number];

const SERVICE_NAME = "correspondencia-santa";
const BAR_WIDTH = 20;
const NAME_WIDTH = 34;

const NOISY_PATH_PREFIXES = [
  "/_next/static",
  "/_next/image",
  "/__nextjs",
  "/favicon.ico",
];

function hrToMs(hr: [number, number]): number {
  return hr[0] * 1000 + hr[1] / 1_000_000;
}

function isNoisyDevSpan(span: ExportedSpan): boolean {
  const target =
    (span.attributes["url.path"] as string | undefined) ??
    (span.attributes["http.target"] as string | undefined) ??
    span.name;

  return NOISY_PATH_PREFIXES.some((prefix) => target.includes(prefix));
}

function renderWaterfallBar(
  offsetMs: number,
  durationMs: number,
  totalMs: number
): string {
  const safeTotal = Math.max(totalMs, 0.1);
  const startIdx = Math.min(
    BAR_WIDTH - 1,
    Math.max(0, Math.floor((offsetMs / safeTotal) * BAR_WIDTH))
  );
  const spanCols = Math.max(1, Math.round((durationMs / safeTotal) * BAR_WIDTH));
  const endIdx = Math.min(BAR_WIDTH, startIdx + spanCols);

  let bar = "";
  for (let i = 0; i < BAR_WIDTH; i++) {
    if (i >= startIdx && i < endIdx) {
      bar += spanCols === 1 && durationMs / safeTotal < 0.05 ? "▌" : "█";
    } else {
      bar += " ";
    }
  }
  return `[${bar}]`;
}

function formatTraceWaterfall(traceId: string, spans: ExportedSpan[]): string {
  const traceStartMs = Math.min(...spans.map((s) => hrToMs(s.startTime)));
  const traceEndMs = Math.max(...spans.map((s) => hrToMs(s.endTime)));
  const totalMs = Math.max(traceEndMs - traceStartMs, 0.1);

  const byId = new Set(spans.map((s) => s.spanContext().spanId));
  const children = new Map<string, ExportedSpan[]>();
  const roots: ExportedSpan[] = [];

  for (const span of spans) {
    const parentId = span.parentSpanContext?.spanId;
    if (parentId && byId.has(parentId)) {
      const list = children.get(parentId) ?? [];
      list.push(span);
      children.set(parentId, list);
    } else {
      roots.push(span);
    }
  }

  const byStart = (a: ExportedSpan, b: ExportedSpan) =>
    hrToMs(a.startTime) - hrToMs(b.startTime);
  roots.sort(byStart);
  for (const list of children.values()) {
    list.sort(byStart);
  }

  const lines: string[] = [
    `\n[otel] trace ${traceId.slice(0, 12)} (${totalMs.toFixed(1)}ms total, ${spans.length} spans)`,
  ];

  const visit = (span: ExportedSpan, prefix: string, isLast: boolean, isRoot: boolean) => {
    const startMs = hrToMs(span.startTime);
    const endMs = hrToMs(span.endTime);
    const durationMs = Math.max(0, endMs - startMs);
    const offsetMs = Math.max(0, startMs - traceStartMs);

    const connector = isRoot ? "" : isLast ? "└─ " : "├─ ";
    const label = `${prefix}${connector}${span.name}`;
    const paddedLabel =
      label.length > NAME_WIDTH
        ? `${label.slice(0, NAME_WIDTH - 1)}…`
        : label.padEnd(NAME_WIDTH, " ");

    const bar = renderWaterfallBar(offsetMs, durationMs, totalMs);
    const timing = `${durationMs.toFixed(1).padStart(7, " ")}ms (+${offsetMs.toFixed(1)}ms)`;
    const status =
      span.status.code === 2
        ? ` ERROR(${span.status.message ?? "unknown"})`
        : "";

    lines.push(`${paddedLabel} ${bar} ${timing}${status}`);

    const kids = children.get(span.spanContext().spanId) ?? [];
    const nextPrefix = isRoot ? "" : `${prefix}${isLast ? "   " : "│  "}`;
    kids.forEach((child, idx) => {
      visit(child, nextPrefix, idx === kids.length - 1, false);
    });
  };

  roots.forEach((root, idx) => {
    visit(root, "", idx === roots.length - 1, true);
  });

  return lines.join("\n");
}

/**
 * Lightweight zero-Docker exporter for local `next dev` that buffers spans
 * per trace and prints a clean ASCII waterfall once the trace completes.
 */
function createDevConsoleExporter(): TraceExporter {
  const pending = new Map<
    string,
    { spans: ExportedSpan[]; timer: ReturnType<typeof setTimeout> }
  >();

  const flushTrace = (traceId: string) => {
    const entry = pending.get(traceId);
    if (!entry) return;
    clearTimeout(entry.timer);
    pending.delete(traceId);
    if (entry.spans.length > 0) {
      console.log(formatTraceWaterfall(traceId, entry.spans));
    }
  };

  return {
    export(spans: ExportedSpan[], resultCallback) {
      for (const span of spans) {
        if (isNoisyDevSpan(span)) continue;

        const traceId = span.spanContext().traceId;
        const existing = pending.get(traceId);
        if (existing) {
          existing.spans.push(span);
          clearTimeout(existing.timer);
          const hasRoot = existing.spans.some(
            (s) => !s.parentSpanContext?.spanId
          );
          existing.timer = setTimeout(
            () => flushTrace(traceId),
            hasRoot ? 50 : 1500
          );
        } else {
          const isRoot = !span.parentSpanContext?.spanId;
          pending.set(traceId, {
            spans: [span],
            timer: setTimeout(() => flushTrace(traceId), isRoot ? 50 : 1500),
          });
        }
      }
      resultCallback({ code: 0 });
    },
    async shutdown() {
      for (const traceId of [...pending.keys()]) {
        flushTrace(traceId);
      }
    },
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
  // If an explicit OTLP endpoint is configured (e.g. local viewer), use it.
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
        "@opentelemetry/instrumentation-fs": { enabled: false },
        "@opentelemetry/instrumentation-dns": { enabled: false },
        "@opentelemetry/instrumentation-net": { enabled: false },
      }),
    ],
  });

  sdk.start();

  process.once("SIGTERM", () => {
    void sdk.shutdown();
  });
}
