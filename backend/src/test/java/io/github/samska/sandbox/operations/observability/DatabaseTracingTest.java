package io.github.samska.sandbox.operations.observability;

import java.time.Duration;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import io.github.samska.sandbox.support.EnforcedApplication;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

/** One trace joins the HTTP request and its SQL statements, with the real database (SS-158); runs in CI. */
class DatabaseTracingTest {

    private static EnforcedApplication app;

    @BeforeAll
    static void start() {
        app = EnforcedApplication.startWith(new Class<?>[] {CollectedSpans.class},
                "--management.tracing.sampling.probability=1.0",
                "--management.opentelemetry.tracing.export.schedule-delay=100ms");
    }

    @AfterAll
    static void stop() {
        app.close();
    }

    @Test
    void sqlSpansJoinTheRequestTrace() throws Exception {
        var collector = app.context().getBean(CollectedSpans.Collector.class);
        collector.clear();
        assertThat(app.client().get("/api/products").status()).isEqualTo(200);
        await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> {
            var spans = collector.spans();
            var server = spans.stream().filter(s -> s.getName().contains("/api/products")).findFirst().orElseThrow();
            assertThat(spans).anyMatch(s -> s.getTraceId().equals(server.getTraceId())
                    && !s.getSpanId().equals(server.getSpanId())
                    && s.getName().toLowerCase().contains("query"));
        });
    }
}
