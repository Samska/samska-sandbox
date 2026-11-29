package io.github.samska.sandbox.cart.api;

import java.util.UUID;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import io.github.samska.sandbox.cart.Cart;
import io.github.samska.sandbox.cart.application.CartApplicationService;
import io.github.samska.sandbox.coordination.CatalogCartCoordinator;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final CartApplicationService cartApplicationService;
    private final CatalogCartCoordinator catalogCartCoordinator;

    public CartController(
            CartApplicationService cartApplicationService,
            CatalogCartCoordinator catalogCartCoordinator) {
        this.cartApplicationService = cartApplicationService;
        this.catalogCartCoordinator = catalogCartCoordinator;
    }

    @GetMapping
    public CartResponse getCart() {
        return response(cartApplicationService.currentCart());
    }

    @PostMapping("/items")
    public CartResponse addItem(@RequestBody AddCartItemRequest request) {
        return response(catalogCartCoordinator.addItem(request.productId(), request.variantId(), request.quantity()));
    }

    @PatchMapping("/items/{productId}")
    public CartResponse updateQuantity(
            @PathVariable UUID productId,
            @RequestParam(name = "variantId", required = false) UUID variantId,
            @RequestBody UpdateCartItemRequest request) {
        return response(cartApplicationService.updateQuantity(productId, variantId, request.quantity()));
    }

    @DeleteMapping("/items/{productId}")
    public CartResponse removeItem(
            @PathVariable UUID productId,
            @RequestParam(name = "variantId", required = false) UUID variantId) {
        return response(cartApplicationService.removeItem(productId, variantId));
    }

    @PutMapping("/discount")
    public CartResponse applyDiscountCode(@RequestBody DiscountCodeRequest request) {
        return response(cartApplicationService.applyDiscountCode(request.code()));
    }

    @DeleteMapping("/discount")
    public CartResponse removeDiscountCode() {
        return response(cartApplicationService.removeDiscountCode());
    }

    private CartResponse response(Cart cart) {
        return CartResponse.from(cartApplicationService.priced(cart));
    }
}
