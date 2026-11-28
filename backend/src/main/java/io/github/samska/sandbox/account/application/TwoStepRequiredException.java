package io.github.samska.sandbox.account.application;

/** The password was right, but this account needs a code from its authenticator app too. */
public class TwoStepRequiredException extends RuntimeException {

    public TwoStepRequiredException() {
        super("A code from the authenticator app is required");
    }
}
