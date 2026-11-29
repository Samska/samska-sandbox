package io.github.samska.sandbox.inventory.storage;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

import io.github.samska.sandbox.account.CurrentAccount;
import io.github.samska.sandbox.audit.AuditKind;
import io.github.samska.sandbox.audit.AuditLog;
import io.github.samska.sandbox.inventory.StockAction;
import io.github.samska.sandbox.inventory.StockLine;
import io.github.samska.sandbox.inventory.StockMovement;
import io.github.samska.sandbox.inventory.application.InsufficientStockException;
import io.github.samska.sandbox.inventory.application.Inventory;
import io.github.samska.sandbox.inventory.application.UnknownStockException;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;

public class JdbcInventory implements Inventory {

    private static final String THRESHOLD_KEY = "low_stock_threshold";
    private static final int DEFAULT_THRESHOLD = 5;
    private static final String SYSTEM = "System";

    private final JdbcClient jdbc;
    private final CurrentAccount currentAccount;
    private final AuditLog audit;

    public JdbcInventory(JdbcClient jdbc, CurrentAccount currentAccount, AuditLog audit) {
        this.jdbc = jdbc;
        this.currentAccount = currentAccount;
        this.audit = audit;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Integer> available(Collection<UUID> productIds) {
        if (productIds.isEmpty()) {
            return Map.of();
        }

        var result = new HashMap<UUID, Integer>();
        jdbc.sql("""
                        SELECT product_id, on_hand AS available FROM stock_levels WHERE product_id IN (:ids)
                        """)
                .param("ids", productIds)
                .query((resultSet, rowNumber) -> {
                    result.put(resultSet.getObject("product_id", UUID.class), resultSet.getInt("available"));
                    return null;
                })
                .list();
        return result;
    }

    @Override
    @Transactional
    public void setOnHand(UUID productId, int onHand, String reason) {
        if (onHand < 0 || onHand > MAX_ON_HAND) {
            throw new IllegalArgumentException("Stock must be between 0 and " + MAX_ON_HAND);
        }

        var previous = lockedOnHand(productId);
        jdbc.sql("""
                        INSERT INTO stock_levels (product_id, on_hand) VALUES (:id, :onHand)
                        ON CONFLICT (product_id) DO UPDATE SET on_hand = EXCLUDED.on_hand
                        """)
                .param("id", productId)
                .param("onHand", onHand)
                .update();
        var delta = onHand - previous.orElse(0);
        if (delta != 0) {
            record(productId, delta, onHand, reason);
        }
    }

    @Override
    @Transactional
    public StockMovement adjust(UUID productId, StockAction action, int quantity, String reason) {
        var cleanReason = requiredReason(reason);
        if (action == null) {
            throw new IllegalArgumentException("An action is required");
        }
        if (quantity < 0 || quantity > MAX_ON_HAND || (action != StockAction.SET && quantity == 0)) {
            throw new IllegalArgumentException("Quantity is out of range");
        }

        var current = lockedOnHand(productId).orElseThrow(UnknownStockException::new);
        var after = switch (action) {
            case ADD -> current + quantity;
            case REMOVE -> current - quantity;
            case SET -> quantity;
        };
        if (after < 0 || after > MAX_ON_HAND) {
            throw new IllegalArgumentException("Stock must stay between 0 and " + MAX_ON_HAND);
        }
        if (after == current) {
            throw new IllegalArgumentException("The stock would not change");
        }

        jdbc.sql("UPDATE stock_levels SET on_hand = :after WHERE product_id = :id")
                .param("after", after)
                .param("id", productId)
                .update();
        var movement = record(productId, after - current, after, cleanReason);
        audit.record(AuditKind.STOCK, stockName(productId), "Stock " + signed(after - current) + " · " + cleanReason
                + " (" + current + " → " + after + ")");
        return movement;
    }

    private static String signed(int delta) {
        return delta > 0 ? "+" + delta : String.valueOf(delta);
    }

    /** The Product's name, or the Product and variant of a variant's stock; the ID if neither exists any more. */
    private String stockName(UUID stockKey) {
        return jdbc.sql("""
                        SELECT COALESCE(
                            (SELECT p.name FROM products p WHERE p.product_id = :id),
                            (SELECT p.name || ' (' || v.size || ' / ' || v.colour || ')'
                             FROM product_variants v JOIN products p ON p.product_id = v.product_id
                             WHERE v.variant_id = :id),
                            CAST(:id AS text))
                        """)
                .param("id", stockKey)
                .query(String.class)
                .single();
    }

    @Override
    @Transactional(readOnly = true)
    public Page<StockMovement> history(UUID productId, PageRequest request) {
        var total = jdbc.sql("SELECT count(*) FROM stock_movements WHERE product_id = :id")
                .param("id", productId)
                .query(Long.class)
                .single();
        var items = jdbc.sql("""
                        SELECT m.movement_id, m.product_id, m.delta, m.on_hand_after, m.reason, m.created_at,
                               COALESCE(a.display_name, :system) AS actor
                        FROM stock_movements m LEFT JOIN accounts a ON a.account_id = m.account_id
                        WHERE m.product_id = :id
                        ORDER BY m.movement_id DESC
                        LIMIT :limit OFFSET :offset
                        """)
                .param("system", SYSTEM)
                .param("id", productId)
                .param("limit", request.size())
                .param("offset", request.offset())
                .query((rs, row) -> movement(rs))
                .list();
        return new Page<>(items, request.page(), request.size(), total);
    }

    @Override
    @Transactional(readOnly = true)
    public int lowStockThreshold() {
        return jdbc.sql("SELECT int_value FROM store_settings WHERE setting_key = :key")
                .param("key", THRESHOLD_KEY)
                .query(Integer.class)
                .optional()
                .orElse(DEFAULT_THRESHOLD);
    }

    @Override
    @Transactional
    public void setLowStockThreshold(int threshold) {
        if (threshold < 0 || threshold > THRESHOLD_MAX) {
            throw new IllegalArgumentException("The threshold must be between 0 and " + THRESHOLD_MAX);
        }
        jdbc.sql("""
                        INSERT INTO store_settings (setting_key, int_value) VALUES (:key, :value)
                        ON CONFLICT (setting_key) DO UPDATE SET int_value = EXCLUDED.int_value
                        """)
                .param("key", THRESHOLD_KEY)
                .param("value", threshold)
                .update();
        audit.record(AuditKind.STOCK, "Low-stock threshold", "Set to " + threshold);
    }

    @Override
    @Transactional
    public void remove(UUID productId) {
        jdbc.sql("DELETE FROM stock_levels WHERE product_id = :id").param("id", productId).update();
    }

    @Override
    @Transactional
    public void consume(List<StockLine> lines, String reason) {
        for (var line : sorted(lines)) {
            // Locks the Product's stock row, so concurrent buyers of the same Product take turns. Lines are
            // visited in Product order to avoid deadlocks.
            var onHand = lockedOnHand(line.productId()).orElse(0);
            if (onHand < line.quantity()) {
                throw new InsufficientStockException(line.productId(), onHand);
            }
            jdbc.sql("UPDATE stock_levels SET on_hand = on_hand - :quantity WHERE product_id = :id")
                    .param("quantity", line.quantity())
                    .param("id", line.productId())
                    .update();
            record(line.productId(), -line.quantity(), onHand - line.quantity(), reason);
        }
    }

    @Override
    @Transactional
    public void restock(List<StockLine> lines, String reason) {
        for (var line : sorted(lines)) {
            var onHand = lockedOnHand(line.productId());
            if (onHand.isEmpty()) {
                continue;
            }
            var after = Math.min(onHand.get() + line.quantity(), MAX_ON_HAND);
            jdbc.sql("UPDATE stock_levels SET on_hand = :after WHERE product_id = :id")
                    .param("after", after)
                    .param("id", line.productId())
                    .update();
            if (after != onHand.get()) {
                record(line.productId(), after - onHand.get(), after, reason);
            }
        }
    }

    private Optional<Integer> lockedOnHand(UUID productId) {
        return jdbc.sql("SELECT on_hand FROM stock_levels WHERE product_id = :id FOR UPDATE")
                .param("id", productId)
                .query(Integer.class)
                .optional();
    }

    /** Appends the history row. Runs in the transaction of the change it describes. */
    private StockMovement record(UUID productId, int delta, int after, String reason) {
        var accountId = accountId();
        var row = jdbc.sql("""
                        INSERT INTO stock_movements (product_id, delta, on_hand_after, reason, account_id)
                        VALUES (:productId, :delta, :after, :reason, :accountId)
                        RETURNING movement_id, created_at
                        """)
                .param("productId", productId)
                .param("delta", delta)
                .param("after", after)
                .param("reason", reason)
                .param("accountId", accountId, java.sql.Types.OTHER)
                .query((rs, n) -> Map.entry(rs.getLong("movement_id"), rs.getTimestamp("created_at").toInstant()))
                .single();
        var actor = accountId == null
                ? SYSTEM
                : jdbc.sql("SELECT display_name FROM accounts WHERE account_id = :id")
                        .param("id", accountId)
                        .query(String.class)
                        .optional()
                        .orElse(SYSTEM);
        return new StockMovement(row.getKey(), productId, delta, after, reason, actor, row.getValue());
    }

    /** The signed-in account, or none when the change is not made by a request (for example the sample seed). */
    private UUID accountId() {
        try {
            return currentAccount.id();
        } catch (IllegalStateException exception) {
            return null;
        }
    }

    private static StockMovement movement(ResultSet rs) throws SQLException {
        return new StockMovement(
                rs.getLong("movement_id"),
                rs.getObject("product_id", UUID.class),
                rs.getInt("delta"),
                rs.getInt("on_hand_after"),
                rs.getString("reason"),
                rs.getString("actor"),
                rs.getTimestamp("created_at").toInstant());
    }

    static String requiredReason(String reason) {
        var clean = reason == null ? "" : reason.strip();
        if (clean.isEmpty() || clean.length() > REASON_MAX) {
            throw new IllegalArgumentException("A reason of 1 to " + REASON_MAX + " characters is required");
        }
        return clean;
    }

    private static List<StockLine> sorted(List<StockLine> lines) {
        return lines.stream().sorted(Comparator.comparing(StockLine::productId)).toList();
    }
}
