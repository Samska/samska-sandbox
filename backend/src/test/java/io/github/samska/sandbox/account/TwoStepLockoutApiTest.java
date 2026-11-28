package io.github.samska.sandbox.account;

import java.time.Instant;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;

import io.github.samska.sandbox.account.application.Totp;
import io.github.samska.sandbox.support.EnforcedApplication;

import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_EMAIL;
import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_PASSWORD;
import static org.assertj.core.api.Assertions.assertThat;

/** The wrong-code wait is kept in memory per account, so this test gets an application of its own. */
class TwoStepLockoutApiTest {

    private static final String LOGIN =
            "{\"email\":\"" + ADMIN_EMAIL + "\",\"password\":\"" + ADMIN_PASSWORD + "\"";

    @Test
    void fiveWrongCodesStopEveryCodeForAWhileEvenTheRightOne() throws Exception {
        try (var app = EnforcedApplication.start("--samska.ratelimit.enabled=false")) {
            var admin = app.client();
            assertThat(admin.post("/api/auth/login", LOGIN + "}").status()).isEqualTo(200);
            var setup = admin.post("/api/admin/two-step/setup", null).body();
            var secret = group("\"secret\":\"([A-Z2-7]+)\"", setup);
            var token = group("\"setupToken\":\"([^\"]+)\"", setup);
            var key = Totp.fromBase32(secret);
            assertThat(admin.post("/api/admin/two-step/enable", "{\"setupToken\":\"" + token + "\",\"code\":\""
                    + Totp.codeFor(key, Totp.stepAt(Instant.now())) + "\"}").status()).isEqualTo(200);

            for (int i = 0; i < 5; i++) {
                assertThat(app.client().post("/api/auth/login", LOGIN + ",\"code\":\"000000\"}").status())
                        .isEqualTo(422);
            }
            var locked = app.client().post("/api/auth/login",
                    LOGIN + ",\"code\":\"" + Totp.codeFor(key, Totp.stepAt(Instant.now()) + 1) + "\"}");

            assertThat(locked.status()).isEqualTo(429);
            assertThat(locked.body()).contains("two-step-locked");
            assertThat(locked.raw().headers().firstValue("Retry-After")).isPresent();
        }
    }

    private static String group(String regex, String text) {
        var matcher = Pattern.compile(regex).matcher(text);
        assertThat(matcher.find()).as(text).isTrue();
        return matcher.group(1);
    }
}
