package io.github.samska.sandbox.inventory.storage;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import io.github.samska.sandbox.inventory.StockAction;
import io.github.samska.sandbox.inventory.StockLine;
import io.github.samska.sandbox.inventory.StockMovement;
import io.github.samska.sandbox.inventory.application.InsufficientStockException;
import io.github.samska.sandbox.inventory.application.Inventory;
import io.github.samska.sandbox.inventory.application.UnknownStockException;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;

/**
 * Test double for the {@code no-database} profile. It checks and decrements stock directly,
 * which is enough for the Catalog and Cart API suites. It keeps the history in memory too.
 */
public class InMemoryInventory implements Inventory {

    private final Map<UUID, Integer> onHand = new ConcurrentHashMap<>();
    private final List<StockMovement> movements = new ArrayList<>();
    private int threshold = 5;
    private long nextId = 1;

    @Override
    public Map<UUID, Integer> available(Collection<UUID> productIds) {
        var result = new HashMap<UUID, Integer>();
        for (var id : productIds) {
            var units = onHand.get(id);
            if (units != null) {
                result.put(id, units);
            }
        }
        return result;
    }

    @Override
    public synchronized void setOnHand(UUID productId, int units, String reason) {
        if (units < 0 || units > MAX_ON_HAND) {
            throw new IllegalArgumentException("Stock must be between 0 and " + MAX_ON_HAND);
        }
        var previous = onHand.put(productId, units);
        var delta = units - (previous == null ? 0 : previous);
        if (delta != 0) {
            record(productId, delta, units, reason);
        }
    }

    @Override
    public synchronized StockMovement adjust(UUID productId, StockAction action, int quantity, String reason) {
        var clean = JdbcInventory.requiredReason(reason);
        if (action == null || quantity < 0 || quantity > MAX_ON_HAND
                || (action != StockAction.SET && quantity == 0)) {
            throw new IllegalArgumentException("Quantity is out of range");
        }
        var current = onHand.get(productId);
        if (current == null) {
            throw new UnknownStockException();
        }
        var after = switch (action) {
            case ADD -> current + quantity;
            case REMOVE -> current - quantity;
            case SET -> quantity;
        };
        if (after < 0 || after > MAX_ON_HAND || after == current) {
            throw new IllegalArgumentException("The stock cannot change to " + after);
        }
        onHand.put(productId, after);
        return record(productId, after - current, after, clean);
    }

    @Override
    public synchronized Page<StockMovement> history(UUID productId, PageRequest request) {
        var all = movements.stream()
                .filter(movement -> movement.productId().equals(productId))
                .sorted(Comparator.comparingLong(StockMovement::id).reversed())
                .toList();
        return Page.of(all, request);
    }

    @Override
    public synchronized int lowStockThreshold() {
        return threshold;
    }

    @Override
    public synchronized void setLowStockThreshold(int value) {
        if (value < 0 || value > THRESHOLD_MAX) {
            throw new IllegalArgumentException("The threshold must be between 0 and " + THRESHOLD_MAX);
        }
        threshold = value;
    }

    @Override
    public void remove(UUID productId) {
        onHand.remove(productId);
    }

    @Override
    public synchronized void consume(List<StockLine> lines, String reason) {
        for (var line : lines) {
            var units = onHand.getOrDefault(line.productId(), 0);
            if (units < line.quantity()) {
                throw new InsufficientStockException(line.productId(), units);
            }
        }
        for (var line : lines) {
            var after = onHand.merge(line.productId(), -line.quantity(), Integer::sum);
            record(line.productId(), -line.quantity(), after, reason);
        }
    }

    @Override
    public synchronized void restock(List<StockLine> lines, String reason) {
        for (var line : lines) {
            var before = onHand.get(line.productId());
            if (before != null) {
                var after = Math.min(before + line.quantity(), MAX_ON_HAND);
                onHand.put(line.productId(), after);
                if (after != before) {
                    record(line.productId(), after - before, after, reason);
                }
            }
        }
    }

    private StockMovement record(UUID productId, int delta, int after, String reason) {
        var movement = new StockMovement(nextId++, productId, delta, after, reason, "System", Instant.now());
        movements.add(movement);
        return movement;
    }
}
