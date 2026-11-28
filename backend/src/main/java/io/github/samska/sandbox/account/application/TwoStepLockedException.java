package io.github.samska.sandbox.account.application;

/** Too many wrong codes: no code is accepted, right or wrong, until the wait ends. */
public class TwoStepLockedException extends RuntimeException {

    private final long retryAfterSeconds;

    public TwoStepLockedException(long retryAfterSeconds) {
        super("Too many wrong codes");
        this.retryAfterSeconds = retryAfterSeconds;
    }

    public long retryAfterSeconds() {
        return retryAfterSeconds;
    }
}
