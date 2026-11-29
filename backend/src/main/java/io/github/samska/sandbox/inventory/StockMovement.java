package io.github.samska.sandbox.inventory;

import java.time.Instant;
import java.util.UUID;

/** One line of a Product's stock history: the change, why, who made it and the stock it left behind. */
public record StockMovement(
        long id, UUID productId, int delta, int stockAfter, String reason, String actor, Instant createdAt) {
}
