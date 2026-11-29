package io.github.samska.sandbox.cart.api;

import java.math.BigDecimal;
import java.util.List;

import io.github.samska.sandbox.cart.application.PricedCart;

/**
 * {@code subtotal} is the sum of the lines, {@code discount} what the applied {@code discountCode} takes off, and
 * {@code total} what is left to pay. {@code discountProblem} is set when the applied code no longer works.
 */
public record CartResponse(
        List<CartItemResponse> items, BigDecimal subtotal, String discountCode, BigDecimal discount,
        String discountProblem, BigDecimal total, long revision) {

    public static CartResponse from(PricedCart priced) {
        var snapshot = priced.snapshot();

        return new CartResponse(
                snapshot.items().stream().map(CartItemResponse::from).toList(),
                snapshot.total(),
                snapshot.discountCode(),
                priced.discount(),
                priced.problem() == null ? null : priced.problem().code(),
                priced.total(),
                snapshot.revision());
    }
}
