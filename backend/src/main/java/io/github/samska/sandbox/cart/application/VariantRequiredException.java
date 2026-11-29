package io.github.samska.sandbox.cart.application;

import java.util.UUID;

/** The Product comes in variants and the request did not choose one. */
public final class VariantRequiredException extends RuntimeException {

    public VariantRequiredException(UUID productId) {
        super("Product " + productId + " requires a variant");
    }
}
