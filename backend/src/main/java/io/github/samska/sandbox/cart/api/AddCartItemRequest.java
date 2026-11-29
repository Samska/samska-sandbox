package io.github.samska.sandbox.cart.api;

import java.util.UUID;

/** {@code variantId} is required for a Product that comes in variants and refused for one that does not. */
public record AddCartItemRequest(UUID productId, Integer quantity, UUID variantId) {

    public AddCartItemRequest(UUID productId, Integer quantity) {
        this(productId, quantity, null);
    }
}
