package io.github.samska.sandbox.discount;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * A discount code (SS-134). {@code expiresOn} is the last day it can be used, in UTC; {@code usageLimit} is the
 * number of Orders that may use it; both are optional. {@code used} counts the Orders that did.
 */
public record DiscountCode(
        String code, DiscountKind kind, BigDecimal value, LocalDate expiresOn, Integer usageLimit, int used,
        boolean active) {

    private static final Pattern CODE = Pattern.compile("[A-Z0-9]{3,20}");
    private static final BigDecimal PERCENT_MAX = new BigDecimal("100");
    private static final BigDecimal FIXED_MAX = new BigDecimal("100000");

    public DiscountCode {
        code = normalize(code);
        if (!CODE.matcher(code).matches()) {
            throw new InvalidDiscountException("A code is 3 to 20 letters and digits");
        }
        if (kind == null) {
            throw new InvalidDiscountException("A code needs a type");
        }
        if (value == null || value.signum() <= 0 || value.scale() > 2
                || value.compareTo(kind == DiscountKind.PERCENT ? PERCENT_MAX : FIXED_MAX) > 0) {
            throw new InvalidDiscountException(kind == DiscountKind.PERCENT
                    ? "A percentage is above 0 and at most 100, with at most two decimals"
                    : "A fixed amount is above 0 and at most 100000, with at most two decimals");
        }
        value = value.setScale(2);
        if (usageLimit != null && (usageLimit < 1 || usageLimit > 1_000_000)) {
            throw new InvalidDiscountException("A usage limit is from 1 to 1000000");
        }
        if (used < 0) {
            throw new InvalidDiscountException("Used must not be negative");
        }
    }

    /** Trimmed and in capitals, so "welcome10" and "WELCOME10" are the same code. */
    public static String normalize(String code) {
        return code == null ? "" : code.strip().toUpperCase(Locale.ROOT);
    }

    /** Why the code cannot be used on {@code today}, or empty when it can. */
    public Optional<DiscountRejection> rejection(LocalDate today) {
        if (!active) {
            return Optional.of(DiscountRejection.INACTIVE);
        }
        if (expiresOn != null && today.isAfter(expiresOn)) {
            return Optional.of(DiscountRejection.EXPIRED);
        }
        if (usageLimit != null && used >= usageLimit) {
            return Optional.of(DiscountRejection.USED_UP);
        }
        return Optional.empty();
    }

    /**
     * The amount off {@code subtotal}, rounded half up to cents. It never exceeds the subtotal, so a total
     * is never negative.
     */
    public BigDecimal discountFor(BigDecimal subtotal) {
        var amount = kind == DiscountKind.PERCENT
                ? subtotal.multiply(value).divide(PERCENT_MAX, 2, RoundingMode.HALF_UP)
                : value;
        return amount.min(subtotal).setScale(2, RoundingMode.HALF_UP);
    }
}
