package io.github.samska.sandbox.order;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * {@code shippingAddress} and {@code note} are absent only for Orders placed before the address was captured.
 */
public record Order(UUID orderId, long orderNumber, UUID requestId, long cartRevision, List<OrderItem> items,
        BigDecimal total, ShippingAddress shippingAddress, String note, String discountCode,
        BigDecimal discountAmount) {

    /** An Order without a discount: {@code total} is the sum of its lines. */
    public Order(UUID orderId, long orderNumber, UUID requestId, long cartRevision, List<OrderItem> items,
            BigDecimal total, ShippingAddress shippingAddress, String note) {
        this(orderId, orderNumber, requestId, cartRevision, items, total, shippingAddress, note, null,
                BigDecimal.ZERO.setScale(2));
    }


    public static final int NOTE_MAX = 200;

    public Order(UUID orderId, long orderNumber, UUID requestId, long cartRevision, List<OrderItem> items,
            BigDecimal total) {
        this(orderId, orderNumber, requestId, cartRevision, items, total, null, null);
    }

    /** The Order number shown to people, such as {@code SK-000128}. */
    public static String displayNumber(long orderNumber) {
        return String.format("SK-%06d", orderNumber);
    }

    public Order {
        if (orderId == null || orderNumber < 1 || requestId == null || cartRevision < 0 || items == null || items.isEmpty()
                || total == null || total.signum() < 0 || discountAmount == null || discountAmount.signum() < 0) {
            throw new IllegalArgumentException("Invalid Order");
        }
        items = List.copyOf(items);
    }
}
