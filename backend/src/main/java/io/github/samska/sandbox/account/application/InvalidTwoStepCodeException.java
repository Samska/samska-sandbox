package io.github.samska.sandbox.account.application;

public class InvalidTwoStepCodeException extends RuntimeException {

    public InvalidTwoStepCodeException() {
        super("The code is not valid");
    }
}
