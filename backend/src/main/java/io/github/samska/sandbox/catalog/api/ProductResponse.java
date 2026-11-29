package io.github.samska.sandbox.catalog.api;

import java.math.BigDecimal;
import java.util.UUID;

import io.github.samska.sandbox.catalog.Product;

/**
 * {@code stock} is the number of units a customer can still buy; {@code lowStock} is true when that is at least
 * one and at most the store's low-stock threshold (SS-132).
 */
public record ProductResponse(
        UUID id, String name, String description, BigDecimal price, String mediaKey, UUID uploadedMediaId,
        int stock, String category, boolean lowStock) {

    public static ProductResponse from(
            Product product, UUID uploadedMediaId, int stock, int lowStockThreshold) {
        return new ProductResponse(
                product.id().value(),
                product.name(),
                product.description(),
                product.price(),
                product.mediaKey(),
                uploadedMediaId,
                stock,
                product.category(),
                stock > 0 && stock <= lowStockThreshold);
    }
}
