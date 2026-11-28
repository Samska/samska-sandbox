package io.github.samska.sandbox.account;

import java.time.Instant;
import java.util.regex.Pattern;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import io.github.samska.sandbox.account.application.Totp;
import io.github.samska.sandbox.support.EnforcedApplication;

import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_EMAIL;
import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_PASSWORD;
import static org.assertj.core.api.Assertions.assertThat;

/** Optional two-step sign-in for the administrator (SS-115), through the real endpoints on PostgreSQL. */
class TwoStepApiTest {

    private static final String LOGIN =
            "{\"email\":\"" + ADMIN_EMAIL + "\",\"password\":\"" + ADMIN_PASSWORD + "\"";
    private static final Pattern SECRET = Pattern.compile("\"secret\":\"([A-Z2-7]+)\"");
    private static final Pattern TOKEN = Pattern.compile("\"setupToken\":\"([^\"]+)\"");
    private static final Pattern RECOVERY = Pattern.compile("\"([A-Z2-9]{4}-[A-Z2-9]{4})\"");

    private static EnforcedApplication app;

    @BeforeAll
    static void start() {
        app = EnforcedApplication.start("--samska.ratelimit.enabled=false");
    }

    @AfterAll
    static void stop() {
        app.close();
    }

    @BeforeEach
    void clean() {
        app.context().getBean(JdbcTemplate.class).execute("TRUNCATE TABLE account_recovery_codes, account_two_step");
    }

    /** Signs in with the password only, as before two-step existed. */
    private EnforcedApplication.Client administrator() throws Exception {
        var browser = app.client();
        assertThat(browser.post("/api/auth/login", LOGIN + "}").status()).isEqualTo(200);
        return browser;
    }

    private static String code(String secret, long stepOffset) {
        return Totp.codeFor(Totp.fromBase32(secret), Totp.stepAt(Instant.now()) + stepOffset);
    }

    private record Enrolled(String secret, java.util.List<String> recovery) {
    }

    private Enrolled enrol(EnforcedApplication.Client browser) throws Exception {
        var setup = browser.post("/api/admin/two-step/setup", null);
        assertThat(setup.status()).isEqualTo(200);
        var secret = group(SECRET, setup.body());
        var token = group(TOKEN, setup.body());
        var enable = browser.post("/api/admin/two-step/enable",
                "{\"setupToken\":\"" + token + "\",\"code\":\"" + code(secret, 0) + "\"}");
        assertThat(enable.status()).isEqualTo(200);
        var recovery = RECOVERY.matcher(enable.body()).results().map(m -> m.group(1)).toList();
        return new Enrolled(secret, recovery);
    }

    private static String group(Pattern pattern, String text) {
        var matcher = pattern.matcher(text);
        assertThat(matcher.find()).as(text).isTrue();
        return matcher.group(1);
    }

    @Test
    void theSecurityScreenReportsOffUntilSetUp() throws Exception {
        var reply = administrator().get("/api/admin/two-step");

        assertThat(reply.status()).isEqualTo(200);
        assertThat(reply.body()).contains("\"available\":true", "\"enabled\":false", "\"recoveryCodesLeft\":0");
    }

    @Test
    void setupGivesAKeyAndAUriForTheAuthenticatorAppWithoutStoringAnything() throws Exception {
        var browser = administrator();

        var setup = browser.post("/api/admin/two-step/setup", null);

        assertThat(setup.status()).isEqualTo(200);
        assertThat(setup.body()).contains("otpauth://totp/Samska%20Store:", "issuer=Samska%20Store");
        assertThat(browser.get("/api/admin/two-step").body()).contains("\"enabled\":false");
    }

    @Test
    void aWrongCodeDuringSetupLeavesTwoStepOff() throws Exception {
        var browser = administrator();
        var setup = browser.post("/api/admin/two-step/setup", null);

        var reply = browser.post("/api/admin/two-step/enable",
                "{\"setupToken\":\"" + group(TOKEN, setup.body()) + "\",\"code\":\"000000\"}");

        assertThat(reply.status()).isEqualTo(422);
        assertThat(reply.body()).contains("invalid-code");
        assertThat(browser.get("/api/admin/two-step").body()).contains("\"enabled\":false");
    }

    @Test
    void turningOnReturnsEightRecoveryCodesAndStoresTheSecretEncrypted() throws Exception {
        var browser = administrator();

        var enrolled = enrol(browser);

        assertThat(enrolled.recovery()).hasSize(8);
        var stored = app.context().getBean(JdbcTemplate.class)
                .queryForObject("SELECT secret_encrypted FROM account_two_step", String.class);
        assertThat(stored).doesNotContain(enrolled.secret());
        var hashes = app.context().getBean(JdbcTemplate.class)
                .queryForList("SELECT code_hash FROM account_recovery_codes", String.class);
        assertThat(hashes).hasSize(8).allSatisfy(hash -> assertThat(enrolled.recovery()).noneMatch(hash::contains));
        assertThat(browser.get("/api/admin/two-step").body())
                .contains("\"enabled\":true", "\"recoveryCodesLeft\":8");
    }

    @Test
    void thePasswordAloneIsNotEnoughOnceTwoStepIsOn() throws Exception {
        enrol(administrator());

        var other = app.client();
        var reply = other.post("/api/auth/login", LOGIN + "}");

        assertThat(reply.status()).isEqualTo(401);
        assertThat(reply.body()).contains("two-step-required");
        assertThat(other.get("/api/auth/me").status()).isEqualTo(204);
    }

    @Test
    void aCurrentCodeSignsInAndTheSameCodeCannotBeUsedAgain() throws Exception {
        var enrolled = enrol(administrator());
        var next = code(enrolled.secret(), 1); // the setup code used the current step; the next step is still valid

        var first = app.client();
        assertThat(first.post("/api/auth/login", LOGIN + ",\"code\":\"" + next + "\"}").status()).isEqualTo(200);
        assertThat(first.get("/api/auth/me").body()).contains(ADMIN_EMAIL);

        var replay = app.client().post("/api/auth/login", LOGIN + ",\"code\":\"" + next + "\"}");
        assertThat(replay.status()).isEqualTo(422);
    }

    @Test
    void aWrongPasswordNeverReachesTheCodeStep() throws Exception {
        var enrolled = enrol(administrator());

        var reply = app.client().post("/api/auth/login",
                "{\"email\":\"" + ADMIN_EMAIL + "\",\"password\":\"wrong-password\",\"code\":\""
                        + code(enrolled.secret(), 1) + "\"}");

        assertThat(reply.status()).isEqualTo(401);
        assertThat(reply.body()).contains("invalid-credentials");
    }

    @Test
    void aRecoveryCodeSignsInOnceAndOnlyOnce() throws Exception {
        var enrolled = enrol(administrator());
        var recovery = enrolled.recovery().get(0);

        assertThat(app.client().post("/api/auth/login",
                LOGIN + ",\"recoveryCode\":\"" + recovery.toLowerCase() + "\"}").status()).isEqualTo(200);
        assertThat(app.client().post("/api/auth/login",
                LOGIN + ",\"recoveryCode\":\"" + recovery + "\"}").status()).isEqualTo(422);

        var browser = app.client();
        browser.post("/api/auth/login", LOGIN + ",\"recoveryCode\":\"" + enrolled.recovery().get(1) + "\"}");
        assertThat(browser.get("/api/admin/two-step").body()).contains("\"recoveryCodesLeft\":6");
    }

    @Test
    void turningOffNeedsACurrentCodeAndThenThePasswordIsEnoughAgain() throws Exception {
        var browser = administrator();
        var enrolled = enrol(browser);

        assertThat(browser.post("/api/admin/two-step/disable", "{\"code\":\"000000\"}").status()).isEqualTo(422);
        var off = browser.post("/api/admin/two-step/disable", "{\"code\":\"" + code(enrolled.secret(), 1) + "\"}");

        assertThat(off.status()).isEqualTo(200);
        assertThat(off.body()).contains("\"enabled\":false");
        assertThat(app.client().post("/api/auth/login", LOGIN + "}").status()).isEqualTo(200);
    }

    @Test
    void newRecoveryCodesReplaceTheOldOnes() throws Exception {
        var browser = administrator();
        var enrolled = enrol(browser);

        var fresh = browser.post("/api/admin/two-step/recovery-codes",
                "{\"code\":\"" + code(enrolled.secret(), 1) + "\"}");

        assertThat(fresh.status()).isEqualTo(200);
        var newCodes = RECOVERY.matcher(fresh.body()).results().map(m -> m.group(1)).toList();
        assertThat(newCodes).hasSize(8).doesNotContainAnyElementsOf(enrolled.recovery());
        assertThat(app.client().post("/api/auth/login",
                LOGIN + ",\"recoveryCode\":\"" + enrolled.recovery().get(0) + "\"}").status()).isEqualTo(422);
    }

    @Test
    void customersAndVisitorsCannotReachTheSecurityScreen() throws Exception {
        var customer = app.customer("buyer-two-step@samska.test");

        assertThat(customer.get("/api/admin/two-step").status()).isEqualTo(403);
        assertThat(customer.post("/api/admin/two-step/setup", null).status()).isEqualTo(403);
        assertThat(app.client().get("/api/admin/two-step").status()).isEqualTo(401);
    }
}
