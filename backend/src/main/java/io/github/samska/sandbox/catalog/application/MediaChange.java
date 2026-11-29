package io.github.samska.sandbox.catalog.application;

public record MediaChange(MediaChangeResult result, ProductSnapshot snapshot) {

    public static MediaChange updated(ProductSnapshot snapshot) {
        return new MediaChange(MediaChangeResult.UPDATED, snapshot);
    }

    public static MediaChange productNotFound() {
        return new MediaChange(MediaChangeResult.PRODUCT_NOT_FOUND, null);
    }

    public static MediaChange capacityExceeded() {
        return new MediaChange(MediaChangeResult.CAPACITY_EXCEEDED, null);
    }

    public static MediaChange imageLimitReached() {
        return new MediaChange(MediaChangeResult.IMAGE_LIMIT_REACHED, null);
    }

    public static MediaChange invalidOrder() {
        return new MediaChange(MediaChangeResult.INVALID_ORDER, null);
    }
}
