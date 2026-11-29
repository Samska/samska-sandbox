package io.github.samska.sandbox.catalog;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * One way a Product is offered: a size and a colour, with a price difference from the Product's price.
 * Its stock is kept by the Inventory under {@link #id()}, exactly as a Product without variants keeps
 * its stock under the Product ID.
 */
public record Variant(UUID id, String size, String colour, BigDecimal priceDelta) {

    public static final int OPTION_MAX = 40;
    public static final BigDecimal DELTA_LIMIT = new BigDecimal("1000");

    public Variant {
        if (id == null) {
            throw new InvalidProductException("A variant needs an ID");
        }
        size = option(size, "Size");
        colour = option(colour, "Colour");
        if (priceDelta == null) {
            priceDelta = BigDecimal.ZERO;
        }
        if (priceDelta.abs().compareTo(DELTA_LIMIT) > 0 || priceDelta.scale() > 2) {
            throw new InvalidProductException("Price difference must be within 1000 with at most two decimals");
        }
        priceDelta = priceDelta.setScale(2);
    }

    private static String option(String value, String label) {
        if (value == null || value.isBlank()) {
            throw new InvalidProductException(label + " must not be blank");
        }
        var trimmed = value.strip();
        if (trimmed.length() > OPTION_MAX || trimmed.chars().anyMatch(Character::isISOControl)) {
            throw new InvalidProductException(label + " must be at most " + OPTION_MAX + " characters");
        }
        return trimmed;
    }

    /** "M / Signal": how the variant is named on a Cart line and an Order. */
    public String label() {
        return size + " / " + colour;
    }

    public BigDecimal priceFor(BigDecimal productPrice) {
        return productPrice.add(priceDelta);
    }

    /** The same size and colour, whatever the letter case. */
    public boolean sameOptionsAs(Variant other) {
        return size.equalsIgnoreCase(other.size) && colour.equalsIgnoreCase(other.colour);
    }
}
