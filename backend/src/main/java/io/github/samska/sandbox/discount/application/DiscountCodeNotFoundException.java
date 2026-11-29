package io.github.samska.sandbox.discount.application;

public final class DiscountCodeNotFoundException extends RuntimeException {

    public DiscountCodeNotFoundException() {
        super("No such discount code");
    }
}
