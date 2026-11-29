package io.github.samska.sandbox.inventory.application;

/** The Product has no stock record, so there is nothing to adjust. */
public final class UnknownStockException extends RuntimeException {

    public UnknownStockException() {
        super("The Product has no stock record");
    }
}
