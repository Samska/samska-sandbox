package io.github.samska.sandbox.cart.storage;

import java.util.List;
import java.util.function.Consumer;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

import io.github.samska.sandbox.account.CurrentAccount;
import io.github.samska.sandbox.cart.Cart;
import io.github.samska.sandbox.cart.CartItem;
import io.github.samska.sandbox.cart.ProductReference;
import io.github.samska.sandbox.cart.Quantity;
import io.github.samska.sandbox.cart.application.CartStore;

public class JdbcCartStore implements CartStore {

    private final JdbcClient jdbc;
    private final CurrentAccount currentAccount;

    public JdbcCartStore(JdbcClient jdbc, CurrentAccount currentAccount) {
        this.jdbc = jdbc;
        this.currentAccount = currentAccount;
    }

    @Override
    @Transactional(readOnly = true)
    public Cart current() {
        return load();
    }

    @Override
    @Transactional
    public Cart update(Consumer<Cart> change) {
        // Creates the owner's row on first use. The row lock
        // serializes every change, so revisions are strictly increasing and no update is lost.
        jdbc.sql("INSERT INTO cart (owner_id, revision) VALUES (:ownerId, 0) ON CONFLICT (owner_id) DO NOTHING")
                .param("ownerId", currentAccount.id())
                .update();
        jdbc.sql("SELECT revision FROM cart WHERE owner_id = :ownerId FOR UPDATE")
                .param("ownerId", currentAccount.id())
                .query(Long.class)
                .single();

        var cart = load();
        var revisionBefore = cart.snapshot().revision();
        change.accept(cart);

        var snapshot = cart.snapshot();
        if (snapshot.revision() != revisionBefore) {
            save(snapshot.items(), snapshot.revision(), snapshot.discountCode());
        }
        return cart;
    }

    private Cart load() {
        var header = jdbc.sql("SELECT revision, discount_code FROM cart WHERE owner_id = :ownerId")
                .param("ownerId", currentAccount.id())
                .query((resultSet, rowNumber) -> new String[] {
                        String.valueOf(resultSet.getLong("revision")), resultSet.getString("discount_code")})
                .optional()
                .orElse(new String[] {"0", null});
        var revision = Long.parseLong(header[0]);

        List<CartItem> items = jdbc.sql("""
                        SELECT product_id, variant_id, variant_label, name, unit_price, quantity
                        FROM cart_items
                        WHERE owner_id = :ownerId
                        ORDER BY line_number
                        """)
                .param("ownerId", currentAccount.id())
                .query((resultSet, rowNumber) -> new CartItem(
                        new ProductReference(
                                resultSet.getObject("product_id", java.util.UUID.class),
                                resultSet.getObject("variant_id", java.util.UUID.class)),
                        resultSet.getString("name"),
                        resultSet.getBigDecimal("unit_price"),
                        new Quantity(resultSet.getInt("quantity")),
                        resultSet.getString("variant_label")))
                .list();

        return Cart.restore(items, revision, header[1]);
    }

    private void save(List<CartItem> items, long revision, String discountCode) {
        jdbc.sql("DELETE FROM cart_items WHERE owner_id = :ownerId")
                .param("ownerId", currentAccount.id())
                .update();

        int lineNumber = 1;
        for (var item : items) {
            jdbc.sql("""
                            INSERT INTO cart_items (owner_id, line_number, product_id, variant_id, variant_label, name, unit_price, quantity)
                            VALUES (:ownerId, :lineNumber, :productId, :variantId, :variantLabel, :name, :unitPrice, :quantity)
                            """)
                    .param("ownerId", currentAccount.id())
                    .param("lineNumber", lineNumber)
                    .param("productId", item.product().value())
                    .param("variantId", item.product().variantId(), java.sql.Types.OTHER)
                    .param("variantLabel", item.variantLabel(), java.sql.Types.VARCHAR)
                    .param("name", item.name())
                    .param("unitPrice", item.unitPrice())
                    .param("quantity", item.quantity().value())
                    .update();
            lineNumber++;
        }

        jdbc.sql("UPDATE cart SET revision = :revision, discount_code = :discountCode WHERE owner_id = :ownerId")
                .param("revision", revision)
                .param("discountCode", discountCode, java.sql.Types.VARCHAR)
                .param("ownerId", currentAccount.id())
                .update();
    }
}
