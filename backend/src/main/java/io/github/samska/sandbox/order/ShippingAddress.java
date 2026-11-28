package io.github.samska.sandbox.order;

import java.util.regex.Pattern;

/**
 * Where an Order goes: a synthetic postal address, copied into the Order when it is placed. Every part is
 * required and limited in length; the postal code accepts letters, digits, spaces and hyphens only.
 */
public record ShippingAddress(String fullName, String line, String city, String postalCode, String country) {

    public static final int NAME_MAX = 80;
    public static final int LINE_MAX = 120;
    public static final int CITY_MAX = 60;
    public static final int COUNTRY_MAX = 60;
    private static final Pattern POSTAL_CODE = Pattern.compile("[A-Za-z0-9][A-Za-z0-9 -]{1,10}[A-Za-z0-9]");

    public ShippingAddress {
        fullName = required(fullName, NAME_MAX, "Name");
        line = required(line, LINE_MAX, "Address");
        city = required(city, CITY_MAX, "City");
        postalCode = required(postalCode, 12, "Postal code");
        country = required(country, COUNTRY_MAX, "Country");
        if (!POSTAL_CODE.matcher(postalCode).matches()) {
            throw new IllegalArgumentException("Postal code must be 3 to 12 letters, digits, spaces or hyphens");
        }
    }

    private static String required(String value, int maxLength, String label) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(label + " is required");
        }
        var trimmed = value.strip();
        if (trimmed.length() > maxLength) {
            throw new IllegalArgumentException(label + " is limited to " + maxLength + " characters");
        }
        if (trimmed.chars().anyMatch(Character::isISOControl)) {
            throw new IllegalArgumentException(label + " must not contain control characters");
        }
        return trimmed;
    }
}
