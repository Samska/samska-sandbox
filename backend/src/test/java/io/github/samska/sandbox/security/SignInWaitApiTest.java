package io.github.samska.sandbox.security;

import java.time.Instant;
import java.util.regex.Pattern;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import io.github.samska.sandbox.account.application.Totp;
import io.github.samska.sandbox.support.EnforcedApplication;

import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_EMAIL;
import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_PASSWORD;
import static org.assertj.core.api.Assertions.assertThat;

/** Repeated failed sign-ins from one client address earn a growing wait (SS-116). */
class SignInWaitApiTest {

    private static final String RIGHT = "{\"email\":\"" + ADMIN_EMAIL + "\",\"password\":\"" + ADMIN_PASSWORD + "\"}";
    private static final String WRONG = "{\"email\":\"" + ADMIN_EMAIL + "\",\"password\":\"wrong-password\"}";

    private static EnforcedApplication app;

    @BeforeAll
    static void start() {
        // The per-minute limit is raised so that only the growing wait is under test.
        app = EnforcedApplication.start("--samska.ratelimit.enabled=true", "--samska.ratelimit.auth-per-minute=100");
    }

    @AfterAll
    static void stop() {
        app.close();
    }

    @Test
    void afterFiveFailuresEvenTheRightPasswordWaitsAndTheAnswerSaysHowLong() throws Exception {
        var client = app.client();

        for (int i = 0; i < 5; i++) {
            assertThat(client.post("/api/auth/login", WRONG).status()).isEqualTo(401);
        }
        var refused = client.post("/api/auth/login", RIGHT);

        assertThat(refused.status()).isEqualTo(429);
        assertThat(refused.body()).contains("sign-in-wait");
        assertThat(Long.parseLong(refused.raw().headers().firstValue("Retry-After").orElseThrow()))
                .isBetween(1L, 60L);
        assertThat(client.get("/api/products").status()).isEqualTo(200);
    }

    @Test
    void askingForTheCodeAfterARightPasswordIsNotAFailedGuess() throws Exception {
        // Runs after the other test may have filled this address's count, so it uses an application of its own.
        try (var fresh = EnforcedApplication.start(
                "--samska.ratelimit.enabled=true", "--samska.ratelimit.auth-per-minute=100")) {
            var admin = fresh.client();
            assertThat(admin.post("/api/auth/login", RIGHT).status()).isEqualTo(200);
            var setup = admin.post("/api/admin/two-step/setup", null).body();
            var secret = group("\"secret\":\"([A-Z2-7]+)\"", setup);
            var token = group("\"setupToken\":\"([^\"]+)\"", setup);
            var code = Totp.codeFor(Totp.fromBase32(secret), Totp.stepAt(Instant.now()));
            assertThat(admin.post("/api/admin/two-step/enable",
                    "{\"setupToken\":\"" + token + "\",\"code\":\"" + code + "\"}").status()).isEqualTo(200);

            for (int i = 0; i < 8; i++) {
                var reply = fresh.client().post("/api/auth/login", RIGHT);
                assertThat(reply.status()).isEqualTo(401);
                assertThat(reply.body()).contains("two-step-required");
            }
        }
    }

    private static String group(String regex, String text) {
        var matcher = Pattern.compile(regex).matcher(text);
        assertThat(matcher.find()).as(text).isTrue();
        return matcher.group(1);
    }
}
