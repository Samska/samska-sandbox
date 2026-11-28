package io.github.samska.sandbox.account.application;

/** Two-step sign-in cannot be used because no encryption key is configured. */
public class TwoStepUnavailableException extends RuntimeException {

    public TwoStepUnavailableException() {
        super("Two-step sign-in is not configured on this server");
    }
}
