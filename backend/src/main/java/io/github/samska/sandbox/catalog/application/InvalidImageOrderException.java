package io.github.samska.sandbox.catalog.application;

/** The requested order does not list exactly the Product's images, each once. */
public final class InvalidImageOrderException extends RuntimeException {

    public InvalidImageOrderException() {
        super("The order must list every image of the Product exactly once");
    }
}
