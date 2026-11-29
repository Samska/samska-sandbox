package io.github.samska.sandbox.shipping.storage;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

import io.github.samska.sandbox.account.CurrentAccount;
import io.github.samska.sandbox.audit.AuditKind;
import io.github.samska.sandbox.audit.AuditLog;
import io.github.samska.sandbox.inventory.StockLine;
import io.github.samska.sandbox.inventory.application.Inventory;
import io.github.samska.sandbox.order.ShippingAddress;
import io.github.samska.sandbox.order.application.OrderNotFoundException;
import io.github.samska.sandbox.order.storage.JdbcOrderStore;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;
import io.github.samska.sandbox.shipping.OrderStatus;
import io.github.samska.sandbox.shipping.Shipment;
import io.github.samska.sandbox.shipping.Shipment.StatusChange;
import io.github.samska.sandbox.shipping.application.InvalidStatusChangeException;
import io.github.samska.sandbox.shipping.application.ShipmentStore;

/**
 * Reads Orders and their status events. The Order tables stay owned by the Order module; this store only
 * reads them to build the tracking and administrator views.
 */
public class JdbcShipmentStore implements ShipmentStore {

    /** The current status is the latest event, or Placed when the Order has none. */
    private static final String CURRENT_STATUS = """
            COALESCE((SELECT e.status FROM order_status_events e WHERE e.order_id = o.order_id
                      ORDER BY e.event_id DESC LIMIT 1), 'PLACED')""";

    private static final String ADMIN_FROM = """
            FROM (SELECT o.order_id, o.order_number, o.created_at, o.total, a.email, %s AS status,
                         o.ship_name, o.ship_line, o.ship_city, o.ship_postal_code, o.ship_country, o.note
                  FROM orders o JOIN accounts a ON a.account_id = o.account_id) x
            """.formatted(CURRENT_STATUS);

    private final JdbcClient jdbc;
    private final CurrentAccount currentAccount;
    private final Inventory inventory;
    private final AuditLog audit;

    public JdbcShipmentStore(JdbcClient jdbc, CurrentAccount currentAccount, Inventory inventory, AuditLog audit) {
        this.jdbc = jdbc;
        this.currentAccount = currentAccount;
        this.inventory = inventory;
        this.audit = audit;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<HistoryEntry> history(OrderStatus status, Long orderNumber, PageRequest request) {
        var from = """
                FROM (SELECT o.order_id, o.order_number, o.created_at, o.total, %s AS status,
                             (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.order_id) AS item_count
                      FROM orders o WHERE o.account_id = :accountId) x
                WHERE (CAST(:status AS text) IS NULL OR x.status = :status)
                  AND (CAST(:orderNumber AS bigint) IS NULL OR x.order_number = :orderNumber)""".formatted(CURRENT_STATUS);
        long total = jdbc.sql("SELECT COUNT(*) " + from)
                .param("accountId", currentAccount.id())
                .param("status", status == null ? null : status.name(), java.sql.Types.VARCHAR)
                .param("orderNumber", orderNumber, java.sql.Types.BIGINT)
                .query(Long.class)
                .single();
        var items = jdbc.sql("SELECT x.* " + from + " ORDER BY x.order_number DESC LIMIT :limit OFFSET :offset")
                .param("accountId", currentAccount.id())
                .param("status", status == null ? null : status.name(), java.sql.Types.VARCHAR)
                .param("orderNumber", orderNumber, java.sql.Types.BIGINT)
                .param("limit", request.size())
                .param("offset", request.offset())
                .query((rs, row) -> new HistoryEntry(
                        rs.getObject("order_id", UUID.class), rs.getLong("order_number"), instant(rs, "created_at"),
                        rs.getInt("item_count"), rs.getBigDecimal("total"), OrderStatus.valueOf(rs.getString("status"))))
                .list();
        return new Page<>(items, request.page(), request.size(), total);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Shipment> track(UUID orderId) {
        if (orderId == null) {
            return Optional.empty();
        }
        return jdbc.sql("""
                        SELECT order_id, order_number, created_at, ship_name, ship_line, ship_city, ship_postal_code,
                               ship_country, note FROM orders
                        WHERE order_id = :orderId AND account_id = :accountId""")
                .param("orderId", orderId)
                .param("accountId", currentAccount.id())
                .query((rs, row) -> Shipment.of(
                        orderId, rs.getLong("order_number"), instant(rs, "created_at"), changes(orderId), address(rs),
                        rs.getString("note")))
                .optional();
    }

    @Override
    @Transactional(readOnly = true)
    public Page<AdminOrder> listAll(OrderStatus status, Long orderNumber, PageRequest request) {
        var from = ADMIN_FROM + """
                WHERE (CAST(:status AS text) IS NULL OR x.status = :status)
                  AND (CAST(:orderNumber AS bigint) IS NULL OR x.order_number = :orderNumber)""";
        long total = jdbc.sql("SELECT COUNT(*) " + from)
                .param("status", status == null ? null : status.name(), java.sql.Types.VARCHAR)
                .param("orderNumber", orderNumber, java.sql.Types.BIGINT)
                .query(Long.class)
                .single();
        var items = jdbc.sql("SELECT x.* " + from + " ORDER BY x.order_number DESC LIMIT :limit OFFSET :offset")
                .param("status", status == null ? null : status.name(), java.sql.Types.VARCHAR)
                .param("orderNumber", orderNumber, java.sql.Types.BIGINT)
                .param("limit", request.size())
                .param("offset", request.offset())
                .query(this::toAdminOrder)
                .list();
        return new Page<>(items, request.page(), request.size(), total);
    }

    private AdminOrder adminOrder(UUID orderId) {
        return jdbc.sql("SELECT x.* " + ADMIN_FROM + " WHERE x.order_id = :orderId")
                .param("orderId", orderId)
                .query(this::toAdminOrder)
                .single();
    }

    @Override
    @Transactional
    public AdminOrder changeStatus(UUID orderId, OrderStatus status) {
        if (orderId == null || status == null) {
            throw new IllegalArgumentException("Order and status are required");
        }

        // Locking the Order row makes two administrators changing it at once take turns.
        var locked = jdbc.sql("SELECT order_id FROM orders WHERE order_id = :orderId FOR UPDATE")
                .param("orderId", orderId)
                .query(UUID.class)
                .optional();
        if (locked.isEmpty()) {
            throw new OrderNotFoundException();
        }

        var current = currentStatus(orderId);
        if (current.isFinal()) {
            throw new InvalidStatusChangeException("A cancelled Order cannot change status");
        }
        if (current == status) {
            throw new InvalidStatusChangeException("The Order already has this status");
        }

        jdbc.sql("INSERT INTO order_status_events (order_id, status) VALUES (:orderId, :status)")
                .param("orderId", orderId)
                .param("status", status.name())
                .update();

        audit.record(AuditKind.ORDER, "Order " + String.format("SK-%06d", orderNumber(orderId)),
                "Status " + label(current) + " → " + label(status));

        if (status == OrderStatus.CANCELLED) {
            var lines = jdbc.sql("SELECT COALESCE(variant_id, product_id) AS stock_key, quantity FROM order_items WHERE order_id = :orderId")
                    .param("orderId", orderId)
                    .query((rs, row) -> new StockLine(rs.getObject("stock_key", UUID.class), rs.getInt("quantity")))
                    .list();
            inventory.restock(lines, "Order " + String.format("SK-%06d", orderNumber(orderId)) + " cancelled");
        }

        return adminOrder(orderId);
    }

    private static String label(OrderStatus status) {
        var name = status.name().toLowerCase().replace('_', ' ');
        return Character.toUpperCase(name.charAt(0)) + name.substring(1);
    }

    private long orderNumber(UUID orderId) {
        return jdbc.sql("SELECT order_number FROM orders WHERE order_id = :orderId")
                .param("orderId", orderId)
                .query(Long.class)
                .single();
    }

    private OrderStatus currentStatus(UUID orderId) {
        return jdbc.sql("SELECT status FROM order_status_events WHERE order_id = :orderId ORDER BY event_id DESC LIMIT 1")
                .param("orderId", orderId)
                .query(String.class)
                .optional()
                .map(OrderStatus::valueOf)
                .orElse(OrderStatus.PLACED);
    }

    private List<StatusChange> changes(UUID orderId) {
        return jdbc.sql("SELECT status, changed_at FROM order_status_events WHERE order_id = :orderId ORDER BY event_id")
                .param("orderId", orderId)
                .query((rs, row) -> new StatusChange(OrderStatus.valueOf(rs.getString("status")), instant(rs, "changed_at")))
                .list();
    }

    private AdminOrder toAdminOrder(ResultSet rs, int row) throws SQLException {
        var orderId = rs.getObject("order_id", UUID.class);
        var lines = jdbc.sql("SELECT name, quantity FROM order_items WHERE order_id = :orderId ORDER BY line_number")
                .param("orderId", orderId)
                .query((items, n) -> new Line(items.getString("name"), items.getInt("quantity")))
                .list();
        return new AdminOrder(orderId, rs.getLong("order_number"), instant(rs, "created_at"), rs.getString("email"),
                rs.getBigDecimal("total"), OrderStatus.valueOf(rs.getString("status")), lines, address(rs),
                rs.getString("note"));
    }

    private static ShippingAddress address(ResultSet rs) throws SQLException {
        return JdbcOrderStore.addressOf(rs.getString("ship_name"), rs.getString("ship_line"),
                rs.getString("ship_city"), rs.getString("ship_postal_code"), rs.getString("ship_country"));
    }

    private static java.time.Instant instant(ResultSet rs, String column) throws SQLException {
        return rs.getObject(column, OffsetDateTime.class).toInstant();
    }
}
