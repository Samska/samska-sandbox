# ADR 0030: Trace And Measure With OpenTelemetry Over OTLP

- Status: Accepted
- Date: 2026-12-05
- Decision makers: Owner (v1.3 scope), implemented by the agent
- Related: SS-157, SS-158, SS-159, [Architecture](../ARCHITECTURE.md), [Operations](../OPERATIONS.md)

## Context

Until v1.3 the store had a request ID in every log line, a small in-memory metrics screen that resets on every restart, and no way to see where time goes inside a request. The owner wants to answer "is it healthy and is it fast?" from data in a hosted viewer (Grafana Cloud), without tying the code to that vendor.

## Decision

- The backend uses Spring Boot's `spring-boot-starter-opentelemetry`: Micrometer Observation creates the spans and metrics, the OpenTelemetry SDK exports them over OTLP/HTTP. It adds no agent and no code in the business modules.
- `net.ttddyy.observation:datasource-micrometer-spring-boot` adds a span for each SQL statement, so one trace shows the HTTP request and its queries. It is not managed by Spring Boot, so its version is pinned in `backend/pom.xml`.
- Export is off unless `SAMSKA_OTLP_ENABLED=true`. The destination and credentials come only from the standard `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_EXPORTER_OTLP_HEADERS` variables, so replacing Grafana Cloud with another OTLP receiver changes configuration, not code.
- Only `/api/` requests are traced; the health probe is not. Production samples 10 percent of traces (`SAMSKA_TRACING_SAMPLE_RATE`); an incoming `traceparent` header is continued, and nginx passes it through.
- Spans carry the route and status, not query strings, cookies, authorization headers or SQL parameter values (tests assert this).
- Logs stay JSON on the console (SS-157) with `requestId`, `traceId` and `spanId`, so a log line and its trace are found from one another.

## Alternatives Considered

- **The OpenTelemetry Java agent.** Needs no dependency but a `-javaagent` flag in the Dockerfile and Railway start command, changes startup, and is harder to test in the build.
- **A vendor SDK (Grafana or Datadog).** Quicker to start, locks the code to one vendor.
- **Prometheus scraping.** Needs a reachable scrape target; Railway services are private, so push over OTLP fits better.
- **`opentelemetry-jdbc` for SQL spans.** Still published as an alpha artifact.

## Consequences

Five runtime artifacts (the starter's transitive OpenTelemetry SDK and OTLP exporter, Micrometer's OTLP registry, and the datasource observation library) are added and tracked by Dependabot. With export off the cost is a few extra beans at startup. The browser and nginx do not produce spans: nginx only forwards `traceparent`, and a trace begins at the backend. Adding an nginx or browser span later is a separate decision.
