package io.github.samska.sandbox.catalog.application;

/** The Product already has the most images it may have. */
public final class ImageLimitReachedException extends RuntimeException {

    public ImageLimitReachedException() {
        super("A Product may have at most " + MediaLimits.MAX_IMAGES_PER_PRODUCT + " images");
    }
}
