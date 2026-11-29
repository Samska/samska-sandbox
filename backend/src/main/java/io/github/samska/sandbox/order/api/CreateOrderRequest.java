package io.github.samska.sandbox.order.api;

import java.util.UUID;

/**
 * {@code requestId} makes a retry safe: the same id always returns the same Order. {@code address} is required;
 * {@code note} is optional.
 */
public record CreateOrderRequest(UUID requestId, Long cartRevision, AddressDto address, String note) {

    public record AddressDto(String fullName, String line, String city, String postalCode, String country) {
    }
}
