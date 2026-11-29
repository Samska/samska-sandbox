package io.github.samska.sandbox.security;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CspReportControllerTest {

    @Test
    void logsOnlyDirectivePagePathAndBlockedOrigin() {
        assertThat(CspReportController.pagePath("https://store.samska.dev/orders?token=secret#x")).isEqualTo("/orders");
        assertThat(CspReportController.pagePath("not a uri")).isEqualTo("invalid");
        assertThat(CspReportController.blocked("https://cdn.example:8443/x.js?id=7")).isEqualTo("https://cdn.example:8443");
        assertThat(CspReportController.blocked("inline")).isEqualTo("inline");
        assertThat(CspReportController.blocked("data:text/html;base64,AAAA")).isEqualTo("other");
        assertThat(CspReportController.word("script-src-elem 'self' https://a")).isEqualTo("script-src-elem");
        assertThat(CspReportController.word("<script>alert(1)</script>")).isEqualTo("other");
    }
}
