package io.github.samska.sandbox.operations.observability;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import io.opentelemetry.sdk.trace.data.SpanData;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Import;

import io.github.samska.sandbox.support.NoDatabaseTest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "management.tracing.sampling.probability=1.0",
        "management.opentelemetry.tracing.export.schedule-delay=100ms"})
@NoDatabaseTest
@Import(CollectedSpans.class)
class TracingApiTest {

    @LocalServerPort
    int port;

    @Autowired
    CollectedSpans.Collector collector;

    @Autowired
    ApplicationContext context;

    @BeforeEach
    void clear() {
        collector.clear();
    }

    private HttpResponse<String> get(String path, String... headers) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(10));
        for (int i = 0; i < headers.length; i += 2) {
            builder.header(headers[i], headers[i + 1]);
        }
        return HttpClient.newHttpClient().send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void anApiRequestProducesAServerSpan() throws Exception {
        assertThat(get("/api/products").statusCode()).isIn(200, 401);
        await().atMost(Duration.ofSeconds(5)).untilAsserted(() ->
                assertThat(collector.spans()).anyMatch(span -> span.getName().contains("/api/products")));
    }

    @Test
    void anIncomingTraceparentIsContinued() throws Exception {
        var traceId = "4bf92f3577b34da6a3ce929d0e0e4736";
        get("/api/products", "traceparent", "00-" + traceId + "-00f067aa0ba902b7-01");
        await().atMost(Duration.ofSeconds(5)).untilAsserted(() ->
                assertThat(collector.spans()).anyMatch(span -> span.getTraceId().equals(traceId)));
    }

    @Test
    void healthChecksAreNotTraced() throws Exception {
        get("/actuator/health");
        get("/api/products");
        await().atMost(Duration.ofSeconds(5)).untilAsserted(() ->
                assertThat(collector.spans()).anyMatch(span -> span.getName().contains("/api/products")));
        assertThat(collector.spans()).noneMatch(span -> span.getName().contains("actuator"));
    }

    @Test
    void spansCarryNoQueryStringCookieOrAuthorization() throws Exception {
        get("/api/products?q=topsecretword", "Cookie", "SESSION=sessionsecret", "Authorization", "Bearer tokensecret");
        await().atMost(Duration.ofSeconds(5)).untilAsserted(() -> assertThat(collector.spans()).isNotEmpty());
        for (SpanData span : collector.spans()) {
            var text = span.getName() + span.getAttributes();
            assertThat(text).doesNotContain("topsecretword").doesNotContain("sessionsecret").doesNotContain("tokensecret");
        }
    }

    @Test
    void exportToTheViewerIsOffUnlessSwitchedOn() {
        assertThat(context.getEnvironment().getProperty("management.tracing.export.otlp.enabled")).isEqualTo("false");
        assertThat(context.getEnvironment().getProperty("management.otlp.metrics.export.enabled")).isEqualTo("false");
        assertThat(context.getBeanNamesForType(io.opentelemetry.exporter.otlp.http.trace.OtlpHttpSpanExporter.class)).isEmpty();
    }
}
