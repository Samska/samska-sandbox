package io.github.samska.sandbox.order;

import java.math.BigDecimal;
import java.util.UUID;

/** {@code variantId} and {@code variantLabel} are set when the line is for a variant of the Product (SS-135). */
public record OrderItem(
        UUID productId, String name, BigDecimal unitPrice, int quantity, BigDecimal lineSubtotal,
        UUID variantId, String variantLabel) {

    public OrderItem(UUID productId, String name, BigDecimal unitPrice, int quantity, BigDecimal lineSubtotal) {
        this(productId, name, unitPrice, quantity, lineSubtotal, null, null);
    }

    /** The ID under which the Inventory keeps this line's stock. */
    public UUID stockKey() {
        return variantId != null ? variantId : productId;
    }


    public OrderItem {
        if (productId == null || name == null || name.isBlank() || unitPrice == null
                || unitPrice.signum() < 0 || quantity < 1 || lineSubtotal == null || lineSubtotal.signum() < 0) {
            throw new IllegalArgumentException("Invalid Order item");
        }
    }
}
