package io.github.samska.sandbox.order.api;

import io.github.samska.sandbox.order.ShippingAddress;

/** An address as the API shows it. */
public record AddressResponse(String fullName, String line, String city, String postalCode, String country) {

    public static AddressResponse from(ShippingAddress address) {
        return address == null ? null
                : new AddressResponse(address.fullName(), address.line(), address.city(), address.postalCode(),
                        address.country());
    }
}
