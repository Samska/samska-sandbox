package io.github.samska.sandbox.cart;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class Cart {

    private final Map<ProductReference, CartItem> items = new LinkedHashMap<>();
    private long revision;
    private String discountCode;

    public static Cart restore(List<CartItem> storedItems, long storedRevision) {
        return restore(storedItems, storedRevision, null);
    }

    public static Cart restore(List<CartItem> storedItems, long storedRevision, String storedDiscountCode) {
        if (storedRevision < 0) {
            throw new InvalidCartException("Cart revision must not be negative");
        }
        var cart = new Cart();
        for (var item : storedItems) {
            if (cart.items.put(item.product(), item) != null) {
                throw new InvalidCartException("Stored Cart repeats a Product");
            }
        }
        cart.revision = storedRevision;
        cart.discountCode = storedDiscountCode;
        return cart;
    }

    public synchronized void addItem(
            ProductReference product,
            String name,
            BigDecimal unitPrice,
            Quantity quantity) {
        addItem(product, name, unitPrice, quantity, null);
    }

    public synchronized void addItem(
            ProductReference product,
            String name,
            BigDecimal unitPrice,
            Quantity quantity,
            String variantLabel) {
        var existingItem = items.get(product);
        items.put(product, existingItem == null
                ? new CartItem(product, name, unitPrice, quantity, variantLabel)
                : existingItem.addQuantity(quantity));
        revision++;
    }

    /** True when any line is for this Product, whichever variant. */
    public synchronized boolean hasProduct(java.util.UUID productId) {
        return items.keySet().stream().anyMatch(reference -> reference.value().equals(productId));
    }

    public synchronized boolean hasItem(ProductReference product) {
        return items.containsKey(product);
    }

    public synchronized void updateQuantity(ProductReference product, Quantity quantity) {
        var existingItem = items.get(product);
        if (existingItem == null) {
            throw new InvalidCartException("Cart item was not found");
        }
        items.put(product, existingItem.withQuantity(quantity));
        revision++;
    }

    public synchronized void removeItem(ProductReference product) {
        if (items.remove(product) == null) {
            throw new InvalidCartException("Cart item was not found");
        }
        revision++;
    }

    public synchronized void clear() {
        if (items.isEmpty() && discountCode == null) {
            return;
        }
        items.clear();
        discountCode = null;
        revision++;
    }

    /** The one code applied to this Cart, in capitals; null when there is none. */
    public synchronized String discountCode() {
        return discountCode;
    }

    public synchronized void applyDiscountCode(String code) {
        discountCode = code;
        revision++;
    }

    public synchronized void removeDiscountCode() {
        if (discountCode != null) {
            discountCode = null;
            revision++;
        }
    }

    public synchronized List<CartItem> items() {
        return List.copyOf(items.values());
    }

    public synchronized CartSnapshot snapshot() {
        return new CartSnapshot(List.copyOf(items.values()), total(), revision, discountCode);
    }

    public synchronized CartSnapshot snapshotForRevision(long expectedRevision) {
        if (revision != expectedRevision) {
            throw new CartRevisionMismatchException(expectedRevision, revision);
        }

        return snapshot();
    }

    public synchronized BigDecimal total() {
        return items.values().stream()
                .map(CartItem::lineSubtotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
