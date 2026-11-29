package io.github.samska.sandbox.cart.application;

import java.util.UUID;

/** The chosen variant is not one of the Product's, or the Product has none. */
public final class UnknownVariantException extends RuntimeException {

    public UnknownVariantException(UUID productId, UUID variantId) {
        super("Product " + productId + " has no variant " + variantId);
    }
}
