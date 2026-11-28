package io.github.samska.sandbox.account;

import java.nio.charset.StandardCharsets;
import java.time.Instant;

import org.junit.jupiter.api.Test;

import io.github.samska.sandbox.account.application.Totp;
import io.github.samska.sandbox.account.application.TwoStepSecretCipher;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class TotpTest {

    /** The RFC 6238 test secret ("12345678901234567890"); the RFC lists 8 digits, these are the last 6. */
    private static final byte[] RFC_SECRET = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);

    @Test
    void producesTheCodesPublishedInRfc6238() {
        assertThat(Totp.codeFor(RFC_SECRET, Totp.stepAt(Instant.ofEpochSecond(59)))).isEqualTo("287082");
        assertThat(Totp.codeFor(RFC_SECRET, Totp.stepAt(Instant.ofEpochSecond(1111111109L)))).isEqualTo("081804");
        assertThat(Totp.codeFor(RFC_SECRET, Totp.stepAt(Instant.ofEpochSecond(2000000000L)))).isEqualTo("279037");
    }

    @Test
    void acceptsTheNeighbouringStepsButNotOlderOnes() {
        var now = Instant.ofEpochSecond(1111111109L);
        var step = Totp.stepAt(now);

        assertThat(Totp.matchingStep(RFC_SECRET, Totp.codeFor(RFC_SECRET, step), now)).contains(step);
        assertThat(Totp.matchingStep(RFC_SECRET, Totp.codeFor(RFC_SECRET, step - 1), now)).contains(step - 1);
        assertThat(Totp.matchingStep(RFC_SECRET, Totp.codeFor(RFC_SECRET, step + 1), now)).contains(step + 1);
        assertThat(Totp.matchingStep(RFC_SECRET, Totp.codeFor(RFC_SECRET, step - 2), now)).isEmpty();
    }

    @Test
    void rejectsMalformedCodes() {
        var now = Instant.ofEpochSecond(59);

        assertThat(Totp.matchingStep(RFC_SECRET, null, now)).isEmpty();
        assertThat(Totp.matchingStep(RFC_SECRET, "28708", now)).isEmpty();
        assertThat(Totp.matchingStep(RFC_SECRET, "28708a", now)).isEmpty();
        assertThat(Totp.matchingStep(RFC_SECRET, " 287082", now)).isEmpty();
    }

    @Test
    void base32RoundTripsAndMatchesTheRfc4648Vector() {
        assertThat(Totp.toBase32("foobar".getBytes(StandardCharsets.US_ASCII))).isEqualTo("MZXW6YTBOI");
        var secret = Totp.newSecret();

        assertThat(Totp.fromBase32(Totp.toBase32(secret))).isEqualTo(secret);
    }

    @Test
    void theCipherRoundTripsAndRefusesAlteredOrMisplacedValues() {
        var cipher = new TwoStepSecretCipher("0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.US_ASCII));
        var sealed = cipher.seal("secret".getBytes(StandardCharsets.US_ASCII), "a".getBytes(StandardCharsets.US_ASCII));

        assertThat(sealed).doesNotContain("secret");
        assertThat(cipher.open(sealed, "a".getBytes(StandardCharsets.US_ASCII)))
                .isEqualTo("secret".getBytes(StandardCharsets.US_ASCII));
        assertThatThrownBy(() -> cipher.open(sealed, "b".getBytes(StandardCharsets.US_ASCII)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> cipher.open(sealed.substring(0, sealed.length() - 2) + "AA",
                "a".getBytes(StandardCharsets.US_ASCII))).isInstanceOf(IllegalArgumentException.class);
    }
}
