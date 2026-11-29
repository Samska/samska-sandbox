package io.github.samska.sandbox.cart.application;

import java.math.BigDecimal;

import io.github.samska.sandbox.cart.CartSnapshot;
import io.github.samska.sandbox.discount.DiscountRejection;

/**
 * The Cart as the buyer sees it. {@code snapshot.total()} is the subtotal of the lines; {@code discount} is what the
 * applied code takes off now and {@code total} is what is left to pay. When the applied code no longer works,
 * {@code problem} says why and the discount is zero.
 */
public record PricedCart(CartSnapshot snapshot, BigDecimal discount, BigDecimal total, DiscountRejection problem) {
}
