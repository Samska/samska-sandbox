package io.github.samska.sandbox.catalog.application;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import io.github.samska.sandbox.catalog.Variant;

/** What the Cart needs to know about a Product; {@code variants} is empty when it has none to choose from. */
public record CatalogProduct(UUID id, String name, BigDecimal price, List<Variant> variants) {

    public CatalogProduct(UUID id, String name, BigDecimal price) {
        this(id, name, price, List.of());
    }

    public CatalogProduct {
        variants = List.copyOf(variants);
    }
}
