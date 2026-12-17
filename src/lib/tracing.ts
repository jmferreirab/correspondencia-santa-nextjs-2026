import {
  SpanStatusCode,
  trace,
  type Attributes,
  type Span,
} from "@opentelemetry/api";

const TRACER_NAME = "correspondencia-santa";

/**
 * Runs a synchronous or asynchronous operation inside an active OpenTelemetry
 * span, recording any thrown error and always ending the span.
 */
export async function withSpan<T>(
  name: string,
  fn: (span: Span) => Promise<T> | T,
  attributes?: Attributes
): Promise<T> {
  const tracer = trace.getTracer(TRACER_NAME);
  return tracer.startActiveSpan(name, { attributes }, async (span) => {
    try {
      return await fn(span);
    } catch (error) {
      if (error instanceof Error) {
        span.recordException(error);
        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: error.message,
        });
      } else {
        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: String(error),
        });
      }
      throw error;
    } finally {
      span.end();
    }
  });
}

/**
 * Returns the Cloud Logging trace field for the active span when running
 * with GOOGLE_CLOUD_PROJECT configured, enabling log-to-trace correlation.
 */
export function getCloudTraceLogFields(): Record<string, string> {
  const projectId = process.env.GOOGLE_CLOUD_PROJECT;
  const spanContext = trace.getActiveSpan()?.spanContext();
  if (!projectId || !spanContext) {
    return {};
  }
  return {
    "logging.googleapis.com/trace": `projects/${projectId}/traces/${spanContext.traceId}`,
    "logging.googleapis.com/spanId": spanContext.spanId,
  };
}
