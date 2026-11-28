package io.github.samska.sandbox.support;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

import io.github.samska.sandbox.order.Order;
import io.github.samska.sandbox.order.OrderSummary;
import io.github.samska.sandbox.order.ShippingAddress;
import io.github.samska.sandbox.order.application.CartSnapshotProvider;
import io.github.samska.sandbox.order.application.OrderResult;
import io.github.samska.sandbox.order.application.OrderStore;
import io.github.samska.sandbox.shipping.OrderStatus;
import io.github.samska.sandbox.shipping.Shipment;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;
import io.github.samska.sandbox.shipping.application.ShipmentStore;

@TestConfiguration(proxyBeanMethods = false)
public class NoDatabaseOrderStoreConfiguration {

    @Bean
    OrderStore orderStore() {
        return new OrderStore() {

            @Override
            public OrderResult create(UUID requestId, long cartRevision, ShippingAddress address, String note,
                    CartSnapshotProvider cartSnapshotProvider) {
                throw new UnsupportedOperationException("Order persistence is not available in this test");
            }

            @Override
            public Optional<ShippingAddress> lastShippingAddress() {
                throw new UnsupportedOperationException("Order persistence is not available in this test");
            }

            @Override
            public Optional<Order> findById(UUID orderId) {
                throw new UnsupportedOperationException("Order persistence is not available in this test");
            }

            @Override
            public List<OrderSummary> listForCurrentAccount() {
                throw new UnsupportedOperationException("Order persistence is not available in this test");
            }

            @Override
            public Optional<OrderSummary> findSummary(UUID orderId) {
                throw new UnsupportedOperationException("Order persistence is not available in this test");
            }
        };
    }

    @Bean
    ShipmentStore shipmentStore() {
        return new ShipmentStore() {

            @Override
            public Page<HistoryEntry> history(OrderStatus status, Long orderNumber, PageRequest request) {
                throw new UnsupportedOperationException("Order persistence is not available in this test");
            }

            @Override
            public Optional<Shipment> track(UUID orderId) {
                throw new UnsupportedOperationException("Order persistence is not available in this test");
            }

            @Override
            public Page<AdminOrder> listAll(OrderStatus status, Long orderNumber, PageRequest request) {
                throw new UnsupportedOperationException("Order persistence is not available in this test");
            }

            @Override
            public AdminOrder changeStatus(UUID orderId, OrderStatus status) {
                throw new UnsupportedOperationException("Order persistence is not available in this test");
            }
        };
    }
}
