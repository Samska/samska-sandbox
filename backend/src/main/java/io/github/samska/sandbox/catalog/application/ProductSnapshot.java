package io.github.samska.sandbox.catalog.application;

import java.util.List;
import java.util.UUID;

import io.github.samska.sandbox.catalog.Product;

/**
 * A Product with its uploaded images. {@code uploadedMediaId} and {@code media} are the primary (first)
 * image; {@code imageIds} lists every image in display order, the primary first. {@code media} carries the
 * bytes; a listing may carry only the IDs ({@code media} is then null) so that images are not loaded for
 * every Product.
 */
public record ProductSnapshot(
        Product product, UUID uploadedMediaId, UploadedMedia media, List<UUID> imageIds) {

    public ProductSnapshot {
        if (media != null && !media.id().equals(uploadedMediaId)) {
            throw new IllegalArgumentException("Media ID must match the media content");
        }
        imageIds = imageIds == null ? List.of() : List.copyOf(imageIds);
        if (imageIds.isEmpty() && uploadedMediaId != null) {
            imageIds = List.of(uploadedMediaId);
        }
        if (!imageIds.isEmpty() && !imageIds.get(0).equals(uploadedMediaId)) {
            throw new IllegalArgumentException("The primary image must come first");
        }
    }

    public ProductSnapshot(Product product, UUID uploadedMediaId, UploadedMedia media) {
        this(product, uploadedMediaId, media, List.of());
    }

    public ProductSnapshot(Product product, UploadedMedia media) {
        this(product, media == null ? null : media.id(), media, List.of());
    }
}
