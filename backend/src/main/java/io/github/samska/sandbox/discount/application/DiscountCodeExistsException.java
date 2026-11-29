package io.github.samska.sandbox.discount.application;

public final class DiscountCodeExistsException extends RuntimeException {

    public DiscountCodeExistsException() {
        super("This code already exists");
    }
}
