package io.github.samska.sandbox.operations.observability;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.annotation.Configuration;


import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

/**
 * What the backend sends when export is on (SS-159): given one base endpoint and an Authorization header (the
 * properties that Spring Boot fills from OTEL_EXPORTER_OTLP_ENDPOINT and OTEL_EXPORTER_OTLP_HEADERS), a fake receiver
 * shows that traces and metrics reach the signal paths under it with the credential.
 */
class OtlpExportTest {

    @Configuration
    @EnableAutoConfiguration
    static class Minimal {
    }

    record Received(String path, String authorization) {
    }

    private HttpServer server;
    private final List<Received> received = new CopyOnWriteArrayList<>();

    @BeforeEach
    void startReceiver() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            received.add(new Received(exchange.getRequestURI().getPath(), exchange.getRequestHeaders().getFirst("Authorization")));
            exchange.getRequestBody().readAllBytes();
            exchange.sendResponseHeaders(200, -1);
            exchange.close();
        });
        server.start();
    }

    @AfterEach
    void stopReceiver() {
        server.stop(0);
    }

    @Test
    void tracesAndMetricsGoToTheSignalPathsWithTheCredential() {
        var base = "http://127.0.0.1:" + server.getAddress().getPort() + "/otlp";
        try (var ctx = new SpringApplicationBuilder(Minimal.class).web(WebApplicationType.NONE)
                .profiles("no-database")
                .run("--spring.main.banner-mode=off",
                        "--management.tracing.export.otlp.enabled=true",
                        "--management.otlp.metrics.export.enabled=true",
                        "--management.otlp.metrics.export.step=1s",
                        "--management.tracing.sampling.probability=1.0",
                        "--management.opentelemetry.tracing.export.schedule-delay=100ms",
                        "--management.opentelemetry.otlp.endpoint=" + base,
                        "--management.opentelemetry.otlp.headers.Authorization=Basic dGVzdDp0ZXN0")) {
            var observationRegistry = ctx.getBean(io.micrometer.observation.ObservationRegistry.class);
            io.micrometer.observation.Observation.start("probe", observationRegistry).stop();
            await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> {
                assertThat(received).extracting(Received::path).contains("/otlp/v1/traces", "/otlp/v1/metrics");
            });
            assertThat(received).allMatch(r -> "Basic dGVzdDp0ZXN0".equals(r.authorization()));
        }
    }
}
