package io.github.samska.sandbox.order.application;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import io.github.samska.sandbox.order.Order;
import io.github.samska.sandbox.order.OrderSummary;
import io.github.samska.sandbox.order.ShippingAddress;

public interface OrderStore {

    /**
     * Places an Order from the Cart snapshot, taking the stock in the same transaction. A request id that
     * already has an Order returns that Order unchanged.
     */
    OrderResult create(UUID requestId, long cartRevision, ShippingAddress shippingAddress, String note,
            CartSnapshotProvider cartSnapshotProvider);

    /** Places an Order without an address; for tests of the store itself. */
    default OrderResult create(UUID requestId, long cartRevision, CartSnapshotProvider cartSnapshotProvider) {
        return create(requestId, cartRevision, null, null, cartSnapshotProvider);
    }

    /** The address of the signed-in account's latest Order that has one, to pre-fill the next checkout. */
    Optional<ShippingAddress> lastShippingAddress();

    Optional<Order> findById(UUID orderId);

    /** The signed-in account's Orders, newest first. */
    List<OrderSummary> listForCurrentAccount();

    /** The signed-in account's Order line; empty for an unknown or foreign Order. */
    Optional<OrderSummary> findSummary(UUID orderId);
}
