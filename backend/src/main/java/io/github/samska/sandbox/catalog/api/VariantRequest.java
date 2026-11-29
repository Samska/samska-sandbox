package io.github.samska.sandbox.catalog.api;

import java.math.BigDecimal;
import java.util.UUID;

/** A variant in a Product form: {@code id} is null for a new one; {@code stock} is units on hand. */
public record VariantRequest(UUID id, String size, String colour, BigDecimal priceDelta, Integer stock) {
}
