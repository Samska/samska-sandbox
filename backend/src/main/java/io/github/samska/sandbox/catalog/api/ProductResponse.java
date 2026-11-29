package io.github.samska.sandbox.catalog.api;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import io.github.samska.sandbox.catalog.Product;

/**
 * {@code stock} is the number of units a customer can still buy; {@code lowStock} is true when that is at least
 * one and at most the store's low-stock threshold (SS-132). {@code uploadedMediaId} is the primary image and
 * {@code imageIds} every uploaded image in display order, the primary first (SS-133).
 */
public record ProductResponse(
        UUID id, String name, String description, BigDecimal price, String mediaKey, UUID uploadedMediaId,
        int stock, String category, boolean lowStock, List<UUID> imageIds, List<VariantResponse> variants) {

    public static ProductResponse from(
            Product product, UUID uploadedMediaId, List<UUID> imageIds, int stock, int lowStockThreshold) {
        return from(product, uploadedMediaId, imageIds, stock, lowStockThreshold, List.of());
    }

    /** For a Product with variants, {@code stock} is the sum over its variants. */
    public static ProductResponse from(
            Product product, UUID uploadedMediaId, List<UUID> imageIds, int stock, int lowStockThreshold,
            List<VariantResponse> variants) {
        return new ProductResponse(
                product.id().value(),
                product.name(),
                product.description(),
                product.price(),
                product.mediaKey(),
                uploadedMediaId,
                stock,
                product.category(),
                stock > 0 && stock <= lowStockThreshold,
                imageIds,
                variants);
    }
}
