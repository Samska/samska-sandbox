package io.github.samska.sandbox.discount.application;

import java.math.BigDecimal;

/** What the Cart and the Orders need from the discount codes. */
public interface Discounts {

    /** What a code takes off {@code subtotal} now; nothing is counted. */
    BigDecimal quote(String code, BigDecimal subtotal);

    /** Counts one use of the code and returns what it takes off {@code subtotal}. Runs in the Order's transaction. */
    BigDecimal redeem(String code, BigDecimal subtotal);
}
