package io.github.samska.sandbox.account.application;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import io.github.samska.sandbox.account.Account;

/**
 * Optional two-step sign-in for an account: an authenticator-app code (TOTP) after the password.
 * Wrong codes are counted per account, in memory: five in a row stop every code for five minutes. The
 * administrator's password is needed before a code is even asked for, so this cannot be used to lock out a
 * stranger's account.
 */
@Service
public class TwoStepService {

    static final int MAX_FAILURES = 5;
    static final Duration LOCK_TIME = Duration.ofMinutes(5);
    static final Duration SETUP_TIME = Duration.ofMinutes(10);
    static final int RECOVERY_CODE_COUNT = 8;
    static final String ISSUER = "Samska Store";

    private static final String RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    public record Status(boolean available, boolean enabled, Instant enabledAt, int recoveryCodesLeft) {
    }

    public record Setup(String secret, String otpauthUri, String setupToken) {
    }

    private record Failures(int count, Instant lockedUntil) {
    }

    private final TwoStepStore store;
    private final PasswordEncoder encoder;
    private final Clock clock;
    private final TwoStepSecretCipher cipher;
    private final Map<UUID, Failures> failures = new ConcurrentHashMap<>();

    public TwoStepService(
            TwoStepStore store,
            PasswordEncoder encoder,
            Clock clock,
            @Value("${samska.security.two-step-key:}") String keyBase64) {
        this.store = store;
        this.encoder = encoder;
        this.clock = clock;
        this.cipher = keyBase64.isBlank() ? null : new TwoStepSecretCipher(Base64.getDecoder().decode(keyBase64.strip()));
    }

    public Status status(UUID accountId) {
        var enrollment = store.find(accountId);
        return new Status(
                cipher != null,
                enrollment.isPresent(),
                enrollment.map(TwoStepStore.Enrollment::enabledAt).orElse(null),
                enrollment.isPresent() ? store.unusedRecoveryCodes(accountId).size() : 0);
    }

    public Setup beginSetup(Account account) {
        requireConfigured();
        var secret = Totp.newSecret();
        var expires = clock.instant().plus(SETUP_TIME).getEpochSecond();
        var plain = ByteBuffer.allocate(Long.BYTES + secret.length).putLong(expires).put(secret).array();
        var token = cipher.seal(plain, setupContext(account.id()));
        var base32 = Totp.toBase32(secret);
        var label = encode(ISSUER) + ":" + encode(account.email());
        var uri = "otpauth://totp/" + label + "?secret=" + base32 + "&issuer=" + encode(ISSUER)
                + "&algorithm=SHA1&digits=6&period=30";
        return new Setup(base32, uri, token);
    }

    /** Turns two-step on after the first code proves the app is set up; returns the recovery codes, shown once. */
    public List<String> enable(Account account, String setupToken, String code) {
        requireConfigured();
        guard(account.id());
        byte[] secret;
        try {
            var plain = cipher.open(setupToken == null ? "" : setupToken, setupContext(account.id()));
            var buffer = ByteBuffer.wrap(plain);
            var expires = buffer.getLong();
            if (Instant.ofEpochSecond(expires).isBefore(clock.instant())) {
                throw new InvalidTwoStepCodeException();
            }
            secret = new byte[buffer.remaining()];
            buffer.get(secret);
        } catch (IllegalArgumentException | java.nio.BufferUnderflowException exception) {
            throw new InvalidTwoStepCodeException();
        }
        var step = Totp.matchingStep(secret, code, clock.instant()).orElseThrow(() -> fail(account.id()));
        var recovery = newRecoveryCodes();
        store.enable(account.id(), cipher.seal(secret, secretContext(account.id())), clock.instant(), hashes(recovery));
        store.advanceStep(account.id(), step);
        failures.remove(account.id());
        return recovery;
    }

    /** Checks the second step of a sign-in; does nothing when the account has not turned two-step on. */
    public void verifySignIn(Account account, String code, String recoveryCode) {
        var enrollment = store.find(account.id());
        if (enrollment.isEmpty()) {
            return;
        }
        requireConfigured(); // fail closed: never sign in without the code an enrolled account needs
        var hasCode = code != null && !code.isBlank();
        var hasRecovery = recoveryCode != null && !recoveryCode.isBlank();
        if (!hasCode && !hasRecovery) {
            throw new TwoStepRequiredException();
        }
        guard(account.id());
        if (hasRecovery) {
            useRecoveryCode(account.id(), recoveryCode);
        } else {
            checkCode(account.id(), enrollment.get(), code);
        }
        failures.remove(account.id());
    }

    public void disable(Account account, String code) {
        confirmCode(account.id(), code);
        store.disable(account.id());
    }

    public List<String> regenerateRecoveryCodes(Account account, String code) {
        confirmCode(account.id(), code);
        var recovery = newRecoveryCodes();
        store.replaceRecoveryCodes(account.id(), hashes(recovery));
        return recovery;
    }

    private void confirmCode(UUID accountId, String code) {
        var enrollment = store.find(accountId).orElseThrow(InvalidTwoStepCodeException::new);
        requireConfigured();
        guard(accountId);
        checkCode(accountId, enrollment, code);
        failures.remove(accountId);
    }

    private void checkCode(UUID accountId, TwoStepStore.Enrollment enrollment, String code) {
        var secret = cipher.open(enrollment.secretEncrypted(), secretContext(accountId));
        var step = Totp.matchingStep(secret, code, clock.instant());
        if (step.isEmpty() || !store.advanceStep(accountId, step.get())) {
            throw fail(accountId);
        }
    }

    private void useRecoveryCode(UUID accountId, String submitted) {
        var normalized = normalizeRecovery(submitted);
        Optional<UUID> match = Optional.empty();
        for (var candidate : store.unusedRecoveryCodes(accountId)) {
            if (encoder.matches(normalized, candidate.hash())) {
                match = Optional.of(candidate.id());
            }
        }
        if (match.isEmpty() || !store.useRecoveryCode(match.get(), clock.instant())) {
            throw fail(accountId);
        }
    }

    private void guard(UUID accountId) {
        var state = failures.get(accountId);
        var now = clock.instant();
        if (state != null && state.lockedUntil() != null && state.lockedUntil().isAfter(now)) {
            throw new TwoStepLockedException(Math.max(1, Duration.between(now, state.lockedUntil()).toSeconds()));
        }
    }

    private InvalidTwoStepCodeException fail(UUID accountId) {
        var now = clock.instant();
        failures.compute(accountId, (id, state) -> {
            var count = (state == null ? 0 : state.count()) + 1;
            return count >= MAX_FAILURES ? new Failures(0, now.plus(LOCK_TIME)) : new Failures(count, null);
        });
        return new InvalidTwoStepCodeException();
    }

    private void requireConfigured() {
        if (cipher == null) {
            throw new TwoStepUnavailableException();
        }
    }

    private List<String> newRecoveryCodes() {
        var codes = new ArrayList<String>();
        for (int i = 0; i < RECOVERY_CODE_COUNT; i++) {
            var raw = new StringBuilder();
            for (int j = 0; j < 8; j++) {
                raw.append(RECOVERY_ALPHABET.charAt(RANDOM.nextInt(RECOVERY_ALPHABET.length())));
            }
            codes.add(raw.substring(0, 4) + "-" + raw.substring(4));
        }
        return codes;
    }

    private List<String> hashes(List<String> codes) {
        return codes.stream().map(code -> encoder.encode(normalizeRecovery(code))).toList();
    }

    private static String normalizeRecovery(String code) {
        return code.replaceAll("[\\s-]", "").toUpperCase(Locale.ROOT);
    }

    private static byte[] setupContext(UUID accountId) {
        return ("two-step-setup:" + accountId).getBytes(StandardCharsets.UTF_8);
    }

    private static byte[] secretContext(UUID accountId) {
        return ("two-step-secret:" + accountId).getBytes(StandardCharsets.UTF_8);
    }

    private static String encode(String value) {
        return java.net.URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }
}
