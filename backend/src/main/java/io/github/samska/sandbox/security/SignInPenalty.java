package io.github.samska.sandbox.security;

import java.time.Clock;
import java.util.concurrent.ConcurrentHashMap;

/**
 * A wait that grows with repeated failed sign-ins from one client address (SS-116). The first
 * {@value #FREE_FAILURES} failures cost nothing; each failure after that doubles the wait, from one minute up
 * to {@value #MAX_WAIT_MINUTES}. A successful sign-in clears the count, and so does an hour without a failure.
 * It is per client address, never per account, so nobody can lock the administrator out. State is in memory
 * and per process, and bounded.
 */
public final class SignInPenalty {

    static final int FREE_FAILURES = 4;
    static final int MAX_WAIT_MINUTES = 15;
    private static final long FORGET_MILLIS = 60 * 60_000L;
    private static final int MAX_KEYS = 10_000;

    public record Decision(boolean allowed, long retryAfterSeconds) {
    }

    private record Record(int failures, long lastFailure, long blockedUntil) {
    }

    private final Clock clock;
    private final ConcurrentHashMap<String, Record> records = new ConcurrentHashMap<>();

    public SignInPenalty(Clock clock) {
        this.clock = clock;
    }

    /** Whether this client may try to sign in now. */
    public Decision check(String client) {
        long now = clock.millis();
        var record = records.get(client);
        if (record != null && record.blockedUntil() > now) {
            return new Decision(false, Math.max(1, (record.blockedUntil() - now + 999) / 1000));
        }
        return new Decision(true, 0);
    }

    public void recordFailure(String client) {
        long now = clock.millis();
        if (records.size() > MAX_KEYS) {
            records.entrySet().removeIf(entry -> now - entry.getValue().lastFailure() >= FORGET_MILLIS);
        }
        records.compute(client, (key, current) -> {
            var failures = (current == null || now - current.lastFailure() >= FORGET_MILLIS ? 0 : current.failures()) + 1;
            long blockedUntil = failures <= FREE_FAILURES ? 0 : now + waitMillis(failures);
            return new Record(failures, now, blockedUntil);
        });
    }

    public void recordSuccess(String client) {
        records.remove(client);
    }

    static long waitMillis(int failures) {
        int doublings = Math.min(failures - FREE_FAILURES - 1, 10);
        long minutes = Math.min(1L << doublings, MAX_WAIT_MINUTES);
        return minutes * 60_000L;
    }
}
