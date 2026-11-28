package io.github.samska.sandbox.account.storage;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import io.github.samska.sandbox.account.application.TwoStepStore;

/** Test double for the {@code no-database} profile. */
public class InMemoryTwoStepStore implements TwoStepStore {

    private record Used(RecoveryCode code, boolean used) {
    }

    private final Map<UUID, Enrollment> enrollments = new ConcurrentHashMap<>();
    private final Map<UUID, Map<UUID, Used>> codes = new ConcurrentHashMap<>();

    @Override
    public Optional<Enrollment> find(UUID accountId) {
        return Optional.ofNullable(enrollments.get(accountId));
    }

    @Override
    public synchronized void enable(UUID accountId, String secretEncrypted, Instant enabledAt, List<String> recoveryHashes) {
        enrollments.put(accountId, new Enrollment(secretEncrypted, enabledAt, 0));
        replaceRecoveryCodes(accountId, recoveryHashes);
    }

    @Override
    public synchronized boolean advanceStep(UUID accountId, long step) {
        var current = enrollments.get(accountId);
        if (current == null || current.lastUsedStep() >= step) {
            return false;
        }
        enrollments.put(accountId, new Enrollment(current.secretEncrypted(), current.enabledAt(), step));
        return true;
    }

    @Override
    public synchronized void disable(UUID accountId) {
        enrollments.remove(accountId);
        codes.remove(accountId);
    }

    @Override
    public synchronized void replaceRecoveryCodes(UUID accountId, List<String> hashes) {
        var fresh = new ConcurrentHashMap<UUID, Used>();
        for (var hash : hashes) {
            var code = new RecoveryCode(UUID.randomUUID(), hash);
            fresh.put(code.id(), new Used(code, false));
        }
        codes.put(accountId, fresh);
    }

    @Override
    public synchronized List<RecoveryCode> unusedRecoveryCodes(UUID accountId) {
        var result = new ArrayList<RecoveryCode>();
        codes.getOrDefault(accountId, Map.of()).values().forEach(entry -> {
            if (!entry.used()) {
                result.add(entry.code());
            }
        });
        return result;
    }

    @Override
    public synchronized boolean useRecoveryCode(UUID recoveryCodeId, Instant usedAt) {
        for (var perAccount : codes.values()) {
            var entry = perAccount.get(recoveryCodeId);
            if (entry != null && !entry.used()) {
                perAccount.put(recoveryCodeId, new Used(entry.code(), true));
                return true;
            }
        }
        return false;
    }
}
