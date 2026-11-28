package io.github.samska.sandbox.account;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import io.github.samska.sandbox.support.EnforcedApplication;

import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_EMAIL;
import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_PASSWORD;
import static org.assertj.core.api.Assertions.assertThat;

/** Sessions are stored in PostgreSQL, so a restart or deploy does not sign the administrator out (SS-111). */
class SessionPersistenceTest {

    private static final String LOGIN =
            "{\"email\":\"" + ADMIN_EMAIL + "\",\"password\":\"" + ADMIN_PASSWORD + "\"}";

    @Test
    void aSignedInSessionSurvivesAServerRestart() throws Exception {
        EnforcedApplication.Client browser;
        try (var first = EnforcedApplication.start()) {
            browser = first.client();
            assertThat(browser.post("/api/auth/login", LOGIN).status()).isEqualTo(200);
            assertThat(browser.get("/api/auth/me").status()).isEqualTo(200);
            assertThat(first.context().getBean(JdbcTemplate.class)
                    .queryForObject("SELECT count(*) FROM spring_session", Integer.class)).isPositive();
        }

        try (var second = EnforcedApplication.start()) {
            var sameBrowser = second.continueSession(browser);
            var me = sameBrowser.get("/api/auth/me");

            assertThat(me.status()).isEqualTo(200);
            assertThat(me.body()).contains(ADMIN_EMAIL);
        }
    }

    @Test
    void signingOutRemovesTheStoredSession() throws Exception {
        try (var app = EnforcedApplication.start()) {
            var jdbc = app.context().getBean(JdbcTemplate.class);
            var browser = app.client();
            assertThat(browser.post("/api/auth/login", LOGIN).status()).isEqualTo(200);
            var before = jdbc.queryForObject("SELECT count(*) FROM spring_session", Integer.class);

            assertThat(browser.post("/api/auth/logout", null).status()).isEqualTo(204);

            assertThat(browser.get("/api/auth/me").status()).isEqualTo(204);
            assertThat(jdbc.queryForObject("SELECT count(*) FROM spring_session", Integer.class))
                    .isLessThan(before);
        }
    }
}
