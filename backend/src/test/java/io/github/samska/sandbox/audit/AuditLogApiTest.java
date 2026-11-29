package io.github.samska.sandbox.audit;

import java.util.List;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;

import io.github.samska.sandbox.support.EnforcedApplication;
import io.github.samska.sandbox.support.EnforcedApplication.Client;

import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_EMAIL;
import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_PASSWORD;
import static io.github.samska.sandbox.support.TestAddresses.ADDRESS_MEMBER;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** SS-146 against the real database: each covered change writes one entry in its own transaction, and nothing else. */
class AuditLogApiTest {

    private static EnforcedApplication app;

    @BeforeAll
    static void start() {
        app = EnforcedApplication.start();
    }

    @AfterAll
    static void stop() {
        app.close();
    }

    private static Client admin() throws Exception {
        var client = app.client();
        assertThat(client.post("/api/auth/login",
                "{\"email\":\"" + ADMIN_EMAIL + "\",\"password\":\"" + ADMIN_PASSWORD + "\"}").status()).isEqualTo(200);
        return client;
    }

    private static String createProduct(Client admin, String name) throws Exception {
        var reply = admin.post("/api/products",
                "{\"name\":\"" + name + "\",\"description\":\"Synthetic\",\"price\":20.00,\"stock\":5}");
        assertThat(reply.status()).as(reply.body()).isEqualTo(201);
        return JsonPath.read(reply.body(), "$.id");
    }

    /** Summaries of the entries whose target is exactly {@code target}, newest first. */
    private static List<String> summaries(Client admin, String target) throws Exception {
        var body = admin.get("/api/admin/audit-log?size=50").body();
        return JsonPath.read(body, "$.items[?(@.target=='" + target + "')].summary");
    }

    @Test
    void anOrderStatusChangeWritesOneEntryAndAFailedChangeWritesNone() throws Exception {
        var admin = admin();
        String productId = createProduct(admin, "Audit Mug " + UUID.randomUUID());
        var shopper = app.customer("audit-buyer@example.test");
        var cart = shopper.post("/api/cart/items", "{\"productId\":\"" + productId + "\",\"quantity\":1}");
        int revision = JsonPath.read(cart.body(), "$.revision");
        var placed = shopper.post("/api/orders", "{\"requestId\":\"" + UUID.randomUUID()
                + "\",\"cartRevision\":" + revision + "," + ADDRESS_MEMBER + "}");
        String orderId = JsonPath.read(placed.body(), "$.orderId");
        String number = JsonPath.read(placed.body(), "$.orderNumber");
        String target = "Order " + number;

        assertThat(admin.put("/api/admin/orders/" + orderId + "/status", "{\"status\":\"PACKED\"}").status())
                .isEqualTo(200);
        // The same status again is refused, and a refused change leaves nothing behind.
        assertThat(admin.put("/api/admin/orders/" + orderId + "/status", "{\"status\":\"PACKED\"}").status())
                .isEqualTo(409);

        assertThat(summaries(admin, target)).containsExactly("Status Placed → Packed");
        var first = JsonPath.<String>read(admin.get("/api/admin/audit-log?kind=ORDER").body(), "$.items[0].actor");
        assertThat(first).isNotBlank();
    }

    @Test
    void productEditsStockAdjustmentsAndCodeChangesEachWriteOneEntry() throws Exception {
        var admin = admin();
        String name = "Audit Lamp " + UUID.randomUUID();
        String id = createProduct(admin, name);
        assertThat(summaries(admin, "Product " + name)).containsExactly("Created · price 20.00");

        var edit = admin.put("/api/products/" + id,
                "{\"name\":\"" + name + "\",\"description\":\"Synthetic\",\"price\":24.50}");
        assertThat(edit.status()).as(edit.body()).isEqualTo(200);
        assertThat(summaries(admin, "Product " + name)).containsExactly("price 20.00 → 24.50", "Created · price 20.00");

        var adjust = admin.post("/api/admin/stock/" + id + "/adjustments",
                "{\"action\":\"ADD\",\"quantity\":4,\"reason\":\"Restock\"}");
        assertThat(adjust.status()).as(adjust.body()).isEqualTo(200);
        assertThat(summaries(admin, name)).containsExactly("Stock +4 · Restock (5 → 9)");

        String code = "AUD" + UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        assertThat(admin.post("/api/admin/discount-codes",
                "{\"code\":\"" + code + "\",\"kind\":\"PERCENT\",\"value\":10,\"usageLimit\":5}").status())
                .isEqualTo(201);
        assertThat(admin.put("/api/admin/discount-codes/" + code,
                "{\"kind\":\"PERCENT\",\"value\":10,\"usageLimit\":5,\"active\":false}").status()).isEqualTo(200);
        assertThat(summaries(admin, "Code " + code)).containsExactly("Deactivated", "Created 10% · limit 5");

        assertThat(admin.delete("/api/products/" + id).status()).isEqualTo(204);
        assertThat(summaries(admin, "Product " + name)).first().isEqualTo("Deleted");
    }

    @Test
    void theLogFiltersByKindPagesAndIsForAdministratorsOnly() throws Exception {
        var admin = admin();
        createProduct(admin, "Audit Page " + UUID.randomUUID());
        createProduct(admin, "Audit Page " + UUID.randomUUID());

        var products = admin.get("/api/admin/audit-log?kind=PRODUCT&size=1&page=2").body();
        assertThat((int) JsonPath.read(products, "$.page")).isEqualTo(2);
        assertThat((int) JsonPath.read(products, "$.size")).isEqualTo(1);
        assertThat(((Number) JsonPath.read(products, "$.total")).longValue()).isGreaterThanOrEqualTo(2);
        assertThat((String) JsonPath.read(products, "$.items[0].kind")).isEqualTo("PRODUCT");

        assertThat(admin.get("/api/admin/audit-log?kind=NOPE").status()).isEqualTo(400);
        assertThat(admin.get("/api/admin/audit-log?size=0").status()).isEqualTo(400);

        var shopper = app.customer("audit-snoop@example.test");
        assertThat(shopper.get("/api/admin/audit-log").status()).isEqualTo(403);
        assertThat(app.client().get("/api/admin/audit-log").status()).isEqualTo(401);
    }

    @Test
    void entriesCannotBeEditedOrDeletedAndTheLogHasNoWriteEndpoint() throws Exception {
        var admin = admin();
        createProduct(admin, "Audit Fixed " + UUID.randomUUID());
        var jdbc = app.context().getBean(JdbcTemplate.class);

        assertThatThrownBy(() -> jdbc.update("UPDATE audit_log SET summary = 'x'"))
                .isInstanceOf(DataAccessException.class).hasMessageContaining("append-only");
        assertThatThrownBy(() -> jdbc.update("DELETE FROM audit_log"))
                .isInstanceOf(DataAccessException.class).hasMessageContaining("append-only");
        assertThat(admin.post("/api/admin/audit-log", "{}").status()).isIn(404, 405);
        assertThat(admin.delete("/api/admin/audit-log").status()).isIn(404, 405);
    }
}
