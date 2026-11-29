package io.github.samska.sandbox.order.api;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import io.github.samska.sandbox.order.Order;

public record OrderResponse(UUID orderId, String orderNumber, long cartRevision,
        List<OrderItemResponse> items, BigDecimal subtotal, String discountCode, BigDecimal discount, BigDecimal total,
        AddressResponse shippingAddress, String note) {

    public static OrderResponse from(Order order) {
        return new OrderResponse(order.orderId(), Order.displayNumber(order.orderNumber()), order.cartRevision(),
                order.items().stream().map(item -> new OrderItemResponse(item.productId(), item.name(),
                        item.unitPrice(), item.quantity(), item.lineSubtotal(), item.variantLabel())).toList(),
                order.total().add(order.discountAmount()), order.discountCode(), order.discountAmount(), order.total(),
                AddressResponse.from(order.shippingAddress()), order.note());
    }

    public record OrderItemResponse(UUID productId, String name, BigDecimal unitPrice,
            int quantity, BigDecimal lineSubtotal, String variant) {
    }
}
