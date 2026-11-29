package io.github.samska.sandbox.inventory.application;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.github.samska.sandbox.inventory.StockAction;
import io.github.samska.sandbox.inventory.StockLine;
import io.github.samska.sandbox.inventory.StockMovement;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;

/**
 * Stock on hand. "Available" is what a customer can still put in a Cart; an Order takes its units out
 * of stock in the same transaction that stores it.
 */
public interface Inventory {

    int MAX_ON_HAND = 100_000;
    int REASON_MAX = 200;
    int THRESHOLD_MAX = 1_000;

    /** Available units per Product; a Product with no stock record has none. */
    Map<UUID, Integer> available(Collection<UUID> productIds);

    default int available(UUID productId) {
        return available(List.of(productId)).getOrDefault(productId, 0);
    }

    /**
     * Sets the units on hand, creating the record when needed. A change is written to the stock history with
     * the reason; setting the value it already has records nothing.
     */
    void setOnHand(UUID productId, int onHand, String reason);

    /**
     * Changes the stock by hand and writes the history row in the same transaction. The stock never goes below
     * zero or above {@link #MAX_ON_HAND}.
     *
     * @throws IllegalArgumentException for a missing reason, a negative quantity or a result out of range
     * @throws UnknownStockException when the Product has no stock record
     */
    StockMovement adjust(UUID productId, StockAction action, int quantity, String reason);

    /** The Product's stock history, newest first. */
    Page<StockMovement> history(UUID productId, PageRequest request);

    /** Products with this many units or fewer (and at least one) are shown as running low. */
    int lowStockThreshold();

    void setLowStockThreshold(int threshold);

    /** Forgets a Product's stock. */
    void remove(UUID productId);

    /**
     * Takes the lines out of stock for good. Must run in the caller's transaction so that a failure
     * rolls back the Order as well.
     *
     * @throws InsufficientStockException when the units are gone
     */
    void consume(List<StockLine> lines, String reason);

    /**
     * Puts units back on hand, for a cancelled Order. A Product that no longer has a stock record stays
     * without one.
     */
    void restock(List<StockLine> lines, String reason);
}
