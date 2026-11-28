package io.github.samska.sandbox.account.application;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TwoStepStore {

    record Enrollment(String secretEncrypted, Instant enabledAt, long lastUsedStep) {
    }

    record RecoveryCode(UUID id, String hash) {
    }

    Optional<Enrollment> find(UUID accountId);

    /** Turns two-step on (or replaces an earlier enrollment) together with its recovery codes. */
    void enable(UUID accountId, String secretEncrypted, Instant enabledAt, List<String> recoveryHashes);

    /** Records the step of an accepted code; false when that step or a later one was already used. */
    boolean advanceStep(UUID accountId, long step);

    /** Removes the enrollment and its recovery codes. */
    void disable(UUID accountId);

    void replaceRecoveryCodes(UUID accountId, List<String> hashes);

    List<RecoveryCode> unusedRecoveryCodes(UUID accountId);

    /** Marks the code used; false when it was already used. */
    boolean useRecoveryCode(UUID recoveryCodeId, Instant usedAt);
}
