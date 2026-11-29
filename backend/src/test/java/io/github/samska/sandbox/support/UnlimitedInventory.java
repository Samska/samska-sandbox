package io.github.samska.sandbox.support;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.github.samska.sandbox.inventory.StockAction;
import io.github.samska.sandbox.inventory.StockLine;
import io.github.samska.sandbox.inventory.StockMovement;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;
import io.github.samska.sandbox.inventory.application.Inventory;

/** For unit tests that are not about stock: every Product has plenty. */
public final class UnlimitedInventory implements Inventory {

    @Override
    public Map<UUID, Integer> available(Collection<UUID> productIds) {
        var result = new HashMap<UUID, Integer>();
        productIds.forEach(id -> result.put(id, Integer.MAX_VALUE));
        return result;
    }

    @Override
    public void setOnHand(UUID productId, int onHand, String reason) {
    }

    @Override
    public StockMovement adjust(UUID productId, StockAction action, int quantity, String reason) {
        throw new UnsupportedOperationException();
    }

    @Override
    public Page<StockMovement> history(UUID productId, PageRequest request) {
        return Page.of(List.of(), request);
    }

    @Override
    public int lowStockThreshold() {
        return 5;
    }

    @Override
    public void setLowStockThreshold(int threshold) {
    }

    @Override
    public void remove(UUID productId) {
    }

    @Override
    public void consume(List<StockLine> lines, String reason) {
    }

    @Override
    public void restock(List<StockLine> lines, String reason) {
    }
}
