package io.github.samska.sandbox.discount;

/** A discount code definition that cannot be stored. */
public final class InvalidDiscountException extends RuntimeException {

    public InvalidDiscountException(String message) {
        super(message);
    }
}
