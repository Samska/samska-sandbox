package io.github.samska.sandbox.catalog.application;

import java.math.BigDecimal;
import java.util.UUID;

/** A variant as the administrator submits it: {@code id} is null for a new one. */
public record VariantDraft(UUID id, String size, String colour, BigDecimal priceDelta) {
}
