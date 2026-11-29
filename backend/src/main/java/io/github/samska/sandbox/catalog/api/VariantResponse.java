package io.github.samska.sandbox.catalog.api;

import java.math.BigDecimal;
import java.util.UUID;

import io.github.samska.sandbox.catalog.Variant;

/** {@code stock} is what a customer can still buy of this variant; {@code price} already includes the difference. */
public record VariantResponse(
        UUID id, String size, String colour, BigDecimal priceDelta, BigDecimal price, int stock, boolean lowStock) {

    public static VariantResponse from(Variant variant, BigDecimal productPrice, int stock, int lowStockThreshold) {
        return new VariantResponse(
                variant.id(), variant.size(), variant.colour(), variant.priceDelta(),
                variant.priceFor(productPrice), stock, stock > 0 && stock <= lowStockThreshold);
    }
}
