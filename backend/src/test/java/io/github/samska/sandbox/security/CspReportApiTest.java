package io.github.samska.sandbox.security;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import io.github.samska.sandbox.support.EnforcedApplication;

import static org.assertj.core.api.Assertions.assertThat;

class CspReportApiTest {

    private static EnforcedApplication app;

    @BeforeAll
    static void start() {
        app = EnforcedApplication.start("--samska.ratelimit.enabled=true");
    }

    @AfterAll
    static void stop() {
        app.close();
    }

    private static final String VALID = """
            {"csp-report":{"document-uri":"https://store.samska.dev/orders?token=secret","violated-directive":"script-src-elem",
            "effective-directive":"script-src-elem","blocked-uri":"https://cdn.example/x.js?id=7","disposition":"enforce"}}""";

    @Test
    void acceptsAWellFormedReportFromABrowserWithoutASessionOrCsrfHeader() throws Exception {
        var reply = app.client().postRaw("/api/csp-report", VALID.getBytes(), "application/csp-report");

        assertThat(reply.status()).isEqualTo(204);
        assertThat(app.client().postWithoutCsrf("/api/csp-report", VALID).status()).isEqualTo(204);
    }

    @Test
    void refusesAReportOverEightKilobytes() throws Exception {
        var padding = "a".repeat(CspReportController.MAX_BYTES);
        var big = "{\"csp-report\":{\"document-uri\":\"" + padding + "\"}}";

        assertThat(app.client().postWithoutCsrf("/api/csp-report", big).status()).isEqualTo(413);
    }

    @Test
    void refusesMalformedOrUnexpectedBodies() throws Exception {
        var client = app.client();

        assertThat(client.postWithoutCsrf("/api/csp-report", "{not json").status()).isEqualTo(400);
        assertThat(client.postWithoutCsrf("/api/csp-report", "{\"other\":1}").status()).isEqualTo(400);
        assertThat(client.postWithoutCsrf("/api/csp-report", "[1,2,3]").status()).isEqualTo(400);
        assertThat(client.postWithoutCsrf("/api/csp-report", "").status()).isEqualTo(400);
    }

    @Test
    void limitsHowManyReportsOneAddressCanSend() throws Exception {
        var client = app.client();
        int refused = 0;

        for (int i = 0; i < 45; i++) {
            if (client.postWithoutCsrf("/api/csp-report", VALID).status() == 429) {
                refused++;
            }
        }

        assertThat(refused).isPositive();
        // The rest of the API keeps its own, separate allowance.
        assertThat(client.get("/api/products").status()).isEqualTo(200);
    }
}
