package io.github.samska.sandbox.cart;

import java.util.UUID;

/** A Cart line's identity: the Product, plus the variant when the Product has any (SS-135). */
public record ProductReference(UUID value, UUID variantId) {

    public ProductReference {
        if (value == null) {
            throw new InvalidCartException("Product reference must not be null");
        }
    }

    public ProductReference(UUID value) {
        this(value, null);
    }

    /** The ID under which the Inventory keeps this line's stock: the variant's when there is one. */
    public UUID stockKey() {
        return variantId != null ? variantId : value;
    }
}
