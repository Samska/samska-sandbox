package io.github.samska.sandbox.discount.application;

import io.github.samska.sandbox.discount.DiscountRejection;

/** The code cannot be applied or used for an Order. */
public final class DiscountRejectedException extends RuntimeException {

    private final DiscountRejection reason;

    public DiscountRejectedException(DiscountRejection reason) {
        super("Discount code refused: " + reason);
        this.reason = reason;
    }

    public DiscountRejection reason() {
        return reason;
    }
}
