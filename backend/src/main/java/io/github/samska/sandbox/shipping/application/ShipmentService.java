package io.github.samska.sandbox.shipping.application;

import java.util.UUID;

import org.springframework.stereotype.Service;

import io.github.samska.sandbox.order.application.OrderNotFoundException;
import io.github.samska.sandbox.paging.InvalidPageRequestException;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;
import io.github.samska.sandbox.shipping.OrderStatus;
import io.github.samska.sandbox.shipping.Shipment;
import io.github.samska.sandbox.shipping.application.ShipmentStore.AdminOrder;
import io.github.samska.sandbox.shipping.application.ShipmentStore.HistoryEntry;

@Service
public class ShipmentService {

    private final ShipmentStore store;

    public ShipmentService(ShipmentStore store) {
        this.store = store;
    }

    /** The tracking of one of the signed-in account's Orders; unknown or foreign Orders are not found. */
    public Shipment track(UUID orderId) {
        return store.track(orderId).orElseThrow(OrderNotFoundException::new);
    }

    /** The signed-in account's Orders, one page, filtered by status and by order number such as SK-000128. */
    public Page<HistoryEntry> history(OrderStatus status, String orderQuery, PageRequest request) {
        return store.history(status, parseOrderNumber(orderQuery), request);
    }

    /** Administrator: every Order, one page, with the same filters. */
    public Page<AdminOrder> listAll(OrderStatus status, String orderQuery, PageRequest request) {
        return store.listAll(status, parseOrderNumber(orderQuery), request);
    }

    /**
     * Accepts {@code SK-000128}, {@code sk-128} or {@code 128}; blank means no filter. Anything else is a bad
     * request rather than an empty list, so a typo is visible.
     */
    static Long parseOrderNumber(String orderQuery) {
        if (orderQuery == null || orderQuery.isBlank()) {
            return null;
        }
        var digits = orderQuery.strip().replaceFirst("(?i)^SK-?", "");
        if (!digits.matches("\\d{1,9}")) {
            throw new InvalidPageRequestException("Order number must look like SK-000128");
        }
        return Long.parseLong(digits);
    }

    /** Administrator: sets an Order's status. */
    public AdminOrder changeStatus(UUID orderId, OrderStatus status) {
        if (status == null) {
            throw new IllegalArgumentException("Status is required");
        }
        return store.changeStatus(orderId, status);
    }
}
