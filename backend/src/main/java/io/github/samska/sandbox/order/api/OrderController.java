package io.github.samska.sandbox.order.api;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.github.samska.sandbox.order.ShippingAddress;
import io.github.samska.sandbox.order.application.OrderApplicationService;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderApplicationService orders;

    public OrderController(OrderApplicationService orders) {
        this.orders = orders;
    }

    @PostMapping
    public ResponseEntity<OrderResponse> create(@RequestBody CreateOrderRequest request) {
        var address = request.address() == null ? null
                : new ShippingAddress(request.address().fullName(), request.address().line(),
                        request.address().city(), request.address().postalCode(), request.address().country());
        var result = orders.create(request.requestId(), request.cartRevision(), address, request.note());
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(OrderResponse.from(result.order()));
    }

    /** The address of the latest Order, to pre-fill checkout; 204 when the account has none yet. */
    @GetMapping("/last-address")
    public ResponseEntity<AddressResponse> lastAddress() {
        return orders.lastShippingAddress()
                .map(address -> ResponseEntity.ok(AddressResponse.from(address)))
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @GetMapping("/{orderId}")
    public OrderResponse byId(@PathVariable UUID orderId) {
        return OrderResponse.from(orders.getById(orderId));
    }
}
