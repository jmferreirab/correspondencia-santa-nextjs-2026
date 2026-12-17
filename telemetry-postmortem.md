# OpenTelemetry Instrumentation Post-Mortem

## 1. Why Built-in Next.js & Cloud Run Visibility Wasn't Enough

Before adding OpenTelemetry, two built-in mechanisms gave partial—but insufficient—visibility:

- **Cloud Run Ingress Tracing:** Cloud Run's load balancer automatically generates a Trace ID and measures total HTTP request latency (e.g., `POST /api/carta 201` in `~9.1s`). However, Cloud Run cannot see inside the Node.js container. Without an in-process exporter sending spans to Google Cloud, clicking that trace in the Cloud Run console fails with **"Error fetching trace data"** (or shows only a single flat bar).
- **Next.js Dev Timing Logs:** In `next dev`, Next.js prints summaries like:
  `POST /api/carta 201 in 9.1s (next.js: 1.6ms, application-code: 9.1s)`
  In production (`node server.js`), Next.js does not print this at all. Even in dev, `"application-code: 9.1s"` is a black box, and Next.js's built-in OTel spans only cover framework boundaries (`POST /api/carta`, `executing api route (app) /api/carta`, `start response`).

---

## 2. Why We Wrapped Steps in Custom Spans (`withSpan`)

Auto-instrumentation alone captures the outer HTTP request and outbound `fetch` calls, but it doesn't know about your application's logical phases. By adding `withSpan()` in [`src/lib/tracing.ts`](src/lib/tracing.ts) and wrapping each step in [`src/app/api/carta/route.ts`](src/app/api/carta/route.ts) and [`src/lib/santa-ai.ts`](src/lib/santa-ai.ts):

- `carta.parse_payload`, `carta.validate`, and `carta.store` are measured individually (`0.1ms` in-memory today, which will immediately highlight latency if [`src/lib/store.ts`](src/lib/store.ts) is later backed by Firestore/Postgres).
- `santa.generate_response`, `santa.get_ai_client`, and `santa.gemini_generate_content` separate SDK/auth setup (`~329ms`) from the actual Vertex AI `fetch POST` (`~8,756ms`).
- Custom attributes (`gen_ai.system`, `gen_ai.request.model`, `gen_ai.request.location`, `gen_ai.response.finish_reason`, `santa.letter_length`) and exceptions are recorded on the spans.
- `getCloudTraceLogFields()` injects `logging.googleapis.com/trace` and `logging.googleapis.com/spanId` into structured debug logs in [`src/lib/santa-ai.ts`](src/lib/santa-ai.ts) so Cloud Logging links directly to Cloud Trace.

---

## 3. Dependency Pivot & Packages Installed

### What changed during installation
We initially tried `@google-cloud/opentelemetry-cloud-trace-exporter`, which hit `@opentelemetry/api` peer dependency conflicts (`<1.10.0` vs `1.10.0`). Checking the current docs confirmed that `@google-cloud/opentelemetry-cloud-trace-exporter` is **deprecated** in favor of Google Cloud's native OTLP endpoint (`https://telemetry.googleapis.com/v1/traces`).

### Final dependencies in [`package.json`](package.json)

| Package | Version | Purpose |
| :--- | :--- | :--- |
| `@opentelemetry/api` | `^1.10.0` | Core tracing API (`trace`, `SpanStatusCode`) used by `withSpan()` |
| `@opentelemetry/sdk-node` | `^0.303.0` | `NodeSDK` lifecycle, context manager, and span processor setup |
| `@opentelemetry/exporter-trace-otlp-http` | `^0.303.0` | Standard OTLP/HTTP exporter targeting `telemetry.googleapis.com` in prod (or `OTEL_EXPORTER_OTLP_ENDPOINT` if set) |
| `@opentelemetry/auto-instrumentations-node` | `^0.85.0` | Auto-instruments HTTP and `fetch` (`undici`) calls (with `fs`, `dns`, and `net` disabled) |
| `@opentelemetry/resources` | `^3.2.0` | Attaches `gcp.project_id` resource attribute from `GOOGLE_CLOUD_PROJECT` |
| `@opentelemetry/semantic-conventions` | `^1.45.0` | Standard OpenTelemetry semantic attribute definitions |
| `google-auth-library` | `^11.4.1` | Supplies Application Default Credentials (ADC) OAuth2 bearer tokens to `telemetry.googleapis.com` |

---

## 4. Cloud Run & GCP Requirements

- **Enabled APIs:** Because traces are sent via the modern OTLP endpoint, enable **Telemetry API** alongside Cloud Trace:
  ```bash
  gcloud services enable telemetry.googleapis.com cloudtrace.googleapis.com
  ```
- **Cloud Trace Storage (Google Cloud Console):** On a project that hasn't stored traces before, open **Trace → Trace Explorer** in the Google Cloud Console and click **Enable** when prompted to initialize Cloud Trace storage (it takes a minute or two to provision).
- **IAM Roles (Service Account):**
  - `roles/telemetry.writer` (for writing OTLP traces to `telemetry.googleapis.com`)
  - `roles/cloudtrace.agent` (for Cloud Trace)
- **Environment & Auth:** No new environment variables or key files are needed. [`Dockerfile`](Dockerfile) already sets `NODE_ENV=production`, `GOOGLE_CLOUD_PROJECT` is already configured for Vertex AI, and `GoogleAuth` automatically uses Cloud Run's attached service account via ADC.

---

## 5. Local Dev Viewing Options: Considered vs. Chosen

| Option | Trade-off | Decision |
| :--- | :--- | :--- |
| **Docker + Jaeger** (`jaegertracing/jaeger`) | Full browser waterfall UI, but requires pulling/running a container image just to inspect local logs | **Rejected** (unnecessary weight & image surface) |
| **Single-binary OTLP viewers** (`otel-desktop-viewer`, `otel-tui`) | Zero-Docker native binaries with rich UIs on port `4318`, but require downloading a binary and running an extra process | **Deferred** (already supported via `OTEL_EXPORTER_OTLP_ENDPOINT` if needed later) |
| **In-process ASCII Waterfall Console Exporter** | Zero external tools/processes; buffers spans by `traceId`, filters static/framework noise (`/_next/static`, `/_next/image`, `/__nextjs`, `/favicon.ico`, `fs`, `dns`, `net`), and prints an indented waterfall in the terminal | **Chosen** in [`src/instrumentation.node.ts`](src/instrumentation.node.ts) |

---

## 6. Verification

- `npm run lint` passed with 0 errors.
- `npm run build` passed (`next build` compiled and type-checked cleanly).
- Live `next dev` trace output confirmed the full 8-span waterfall for `POST /api/carta`, clearly isolating the `~8.76s` Vertex AI `fetch` from `~329ms` of SDK/auth overhead and `0.1ms` of local storage.

---

## 7. Trace Noise Audit & Simplification Recommendations

An audit of the current instrumentation identified several places where short-lived or stacked spans add visual noise in both the local ASCII waterfall and Cloud Trace without adding proportional diagnostic value. The following simplifications have been applied:

### Strongest Candidates for Removal / Consolidation

- **Remove `santa.get_ai_client` ([`src/lib/santa-ai.ts`](src/lib/santa-ai.ts)):**
  The span has been removed. `getAiClient()` still checks `GOOGLE_CLOUD_PROJECT`, constructs `GoogleGenAI` once, and caches it in `cachedAi`; object construction is local, while credential fetching and API validation occur lazily during `generateContent()`.
- **Merge `santa.gemini_generate_content` into `santa.generate_response` ([`src/lib/santa-ai.ts`](src/lib/santa-ai.ts)):**
  The nested span has been removed. `gen_ai.system`, `gen_ai.request.model`, and `gen_ai.request.location` are now attributes on `santa.generate_response`, leaving the auto-instrumented outbound `fetch` span available to distinguish the network request.

### Spans Worth Keeping (or Deferring Removal) for Future Coverage

- **`carta.parse_payload` ([`src/app/api/carta/route.ts`](src/app/api/carta/route.ts)):**
  The span is retained to observe incoming body reads and JSON parsing.
- **`carta.validate` ([`src/app/api/carta/route.ts`](src/app/api/carta/route.ts)):**
  The span has been removed because validation currently consists only of `typeof`, `.trim()`, and `.length` checks. The validation itself remains in place; only its trace span was removed.
- **`carta.store` and `carta.list` ([`src/app/api/carta/route.ts`](src/app/api/carta/route.ts)):**
  Both spans are retained for future coverage if the in-memory operations migrate to a real database (Firestore/Postgres).
- **Deferred: static-asset filtering in production ([`src/instrumentation.node.ts`](src/instrumentation.node.ts)):**
  `isNoisyDevSpan()` currently filters `/_next/static`, `/_next/image`, `/__nextjs`, and `/favicon.ico` only in `createDevConsoleExporter()`. If those paths create noise in Cloud Trace, the same filter can be promoted to a shared `SpanProcessor` or `Sampler`.
