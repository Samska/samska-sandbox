package io.github.samska.sandbox.inventory;

import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import io.github.samska.sandbox.support.EnforcedApplication;
import io.github.samska.sandbox.support.EnforcedApplication.Client;

import static io.github.samska.sandbox.support.TestAddresses.ADDRESS_MEMBER;
import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_EMAIL;
import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_PASSWORD;
import static org.assertj.core.api.Assertions.assertThat;

class InventoryApiTest {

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

    private static Client customer(String email) throws Exception {
        return app.customer(email);
    }

    private static String product(Client admin, String stockJson) throws Exception {
        var reply = admin.post("/api/products", "{\"name\":\"Stock " + UUID.randomUUID()
                + "\",\"description\":\"Synthetic\",\"price\":10" + stockJson + "}");
        assertThat(reply.status()).as(reply.body()).isEqualTo(201);
        return JsonPath.read(reply.body(), "$.id");
    }

    private static int stockOf(Client client, String id) throws Exception {
        return JsonPath.read(client.get("/api/products/" + id).body(), "$.stock");
    }

    private static int add(Client client, String id, int quantity) throws Exception {
        return client.post("/api/cart/items", "{\"productId\":\"" + id + "\",\"quantity\":" + quantity + "}").status();
    }

    private static int place(Client client, String productId, int quantity) throws Exception {
        var cart = client.post("/api/cart/items", "{\"productId\":\"" + productId + "\",\"quantity\":" + quantity + "}");
        assertThat(cart.status()).as(cart.body()).isEqualTo(200);
        int revision = JsonPath.read(cart.body(), "$.revision");
        return placeAtRevision(client, UUID.randomUUID(), revision).status();
    }

    private static EnforcedApplication.Reply placeAtRevision(Client client, UUID requestId, int revision)
            throws Exception {
        return client.post("/api/orders", "{\"requestId\":\"" + requestId + "\",\"cartRevision\":" + revision + "," + ADDRESS_MEMBER + "}");
    }

    @Test
    void newProductsStartWithTwentyFiveUnitsUnlessAnotherStockIsGiven() throws Exception {
        var admin = admin();

        assertThat(stockOf(admin, product(admin, ""))).isEqualTo(25);
        assertThat(stockOf(admin, product(admin, ",\"stock\":4"))).isEqualTo(4);
        assertThat(stockOf(admin, product(admin, ",\"stock\":0"))).isZero();
    }

    @Test
    void theAdministratorChangesAndValidatesStock() throws Exception {
        var admin = admin();
        var id = product(admin, ",\"stock\":3");

        var updated = admin.put("/api/products/" + id,
                "{\"name\":\"Renamed\",\"description\":\"x\",\"price\":10,\"stock\":9}");
        assertThat(updated.status()).isEqualTo(200);
        assertThat((Integer) JsonPath.read(updated.body(), "$.stock")).isEqualTo(9);

        var untouched = admin.put("/api/products/" + id, "{\"name\":\"Again\",\"description\":\"x\",\"price\":10}");
        assertThat((Integer) JsonPath.read(untouched.body(), "$.stock")).isEqualTo(9);

        assertThat(admin.put("/api/products/" + id,
                "{\"name\":\"Bad\",\"description\":\"x\",\"price\":10,\"stock\":-1}").status()).isEqualTo(400);
        assertThat(admin.post("/api/products",
                "{\"name\":\"Bad\",\"description\":\"x\",\"price\":10,\"stock\":1000000}").status()).isEqualTo(400);
        assertThat(stockOf(admin, id)).isEqualTo(9);
    }

    @Test
    void listingCarriesTheAvailableUnitsOfEveryProduct() throws Exception {
        var admin = admin();
        var id = product(admin, ",\"stock\":6");

        var list = admin.get("/api/products?size=50");

        assertThat((java.util.List<Integer>) JsonPath.read(list.body(), "$.items[?(@.id=='" + id + "')].stock"))
                .containsExactly(6);
    }

    @Test
    void theCartRefusesMoreThanIsAvailableAndSoldOutProducts() throws Exception {
        var admin = admin();
        var scarce = product(admin, ",\"stock\":2");
        var soldOut = product(admin, ",\"stock\":0");
        var shopper = customer("cart-stock@example.test");

        assertThat(add(shopper, scarce, 3)).isEqualTo(409);
        var refused = shopper.post("/api/cart/items", "{\"productId\":\"" + scarce + "\",\"quantity\":3}");
        assertThat((String) JsonPath.read(refused.body(), "$.code")).isEqualTo("out-of-stock");
        assertThat((Integer) JsonPath.read(refused.body(), "$.available")).isEqualTo(2);
        assertThat(add(shopper, soldOut, 1)).isEqualTo(409);

        assertThat(add(shopper, scarce, 2)).isEqualTo(200);
        assertThat(add(shopper, scarce, 1)).isEqualTo(409);
        assertThat(shopper.send("PATCH", "/api/cart/items/" + scarce, "{\"quantity\":3}").status()).isEqualTo(409);
        assertThat(shopper.send("PATCH", "/api/cart/items/" + scarce, "{\"quantity\":1}").status()).isEqualTo(200);
    }

    @Test
    void placingTheOrderTakesTheUnitsAndAReplayTakesNoMore() throws Exception {
        var admin = admin();
        var id = product(admin, ",\"stock\":5");
        var shopper = customer("consumer@example.test");
        var cart = shopper.post("/api/cart/items", "{\"productId\":\"" + id + "\",\"quantity\":2}");
        int revision = JsonPath.read(cart.body(), "$.revision");
        var requestId = UUID.randomUUID();

        assertThat(stockOf(shopper, id)).isEqualTo(5);
        assertThat(placeAtRevision(shopper, requestId, revision).status()).isEqualTo(201);
        assertThat(stockOf(shopper, id)).isEqualTo(3);

        assertThat(placeAtRevision(shopper, requestId, revision).status()).isEqualTo(200);
        assertThat(stockOf(shopper, id)).isEqualTo(3);
    }

    @Test
    void theSecondOrderForTheLastUnitIsRefusedAndRecordsNothing() throws Exception {
        var admin = admin();
        var id = product(admin, ",\"stock\":1");
        var first = customer("first-unit@example.test");
        var second = customer("second-unit@example.test");
        // Both carts hold the unit before either places an Order.
        var firstCart = first.post("/api/cart/items", "{\"productId\":\"" + id + "\",\"quantity\":1}");
        var secondCart = second.post("/api/cart/items", "{\"productId\":\"" + id + "\",\"quantity\":1}");
        int firstRevision = JsonPath.read(firstCart.body(), "$.revision");
        int secondRevision = JsonPath.read(secondCart.body(), "$.revision");

        assertThat(placeAtRevision(first, UUID.randomUUID(), firstRevision).status()).isEqualTo(201);
        var refused = placeAtRevision(second, UUID.randomUUID(), secondRevision);

        assertThat(refused.status()).isEqualTo(409);
        assertThat((String) JsonPath.read(refused.body(), "$.code")).isEqualTo("out-of-stock");
        assertThat((Object) JsonPath.read(second.get("/api/orders").body(), "$.items")).asList().isEmpty();
        // The refused Cart is untouched, so the customer can adjust it.
        assertThat((Object) JsonPath.read(second.get("/api/cart").body(), "$.items")).asList().hasSize(1);
        assertThat(stockOf(second, id)).isZero();
    }

    @Test
    void aSoldOutProductCannotBeBoughtAgain() throws Exception {
        var admin = admin();
        var id = product(admin, ",\"stock\":1");
        var shopper = customer("last-unit@example.test");

        assertThat(place(shopper, id, 1)).isEqualTo(201);

        assertThat(add(shopper, id, 1)).isEqualTo(409);
        assertThat(stockOf(shopper, id)).isZero();
    }

    @Test
    void deletingAProductForgetsItsStock() throws Exception {
        var admin = admin();
        var id = product(admin, ",\"stock\":4");

        assertThat(admin.delete("/api/products/" + id).status()).isEqualTo(204);

        var recreated = admin.get("/api/products/" + id);
        assertThat(recreated.status()).isEqualTo(404);
    }

    private static EnforcedApplication.Reply adjust(Client client, String id, String action, int quantity,
            String reason) throws Exception {
        return client.post("/api/admin/stock/" + id + "/adjustments",
                "{\"action\":\"" + action + "\",\"quantity\":" + quantity + ",\"reason\":\"" + reason + "\"}");
    }

    @Test
    void theAdministratorAdjustsStockWithAReasonAndSeesItInTheHistory() throws Exception {
        var admin = admin();
        var id = product(admin, ",\"stock\":3");

        var added = adjust(admin, id, "ADD", 10, "Restock from workshop");
        assertThat(added.status()).as(added.body()).isEqualTo(200);
        assertThat((Integer) JsonPath.read(added.body(), "$.delta")).isEqualTo(10);
        assertThat((Integer) JsonPath.read(added.body(), "$.stockAfter")).isEqualTo(13);
        assertThat((String) JsonPath.read(added.body(), "$.actor")).isNotBlank().isNotEqualTo("System");
        assertThat(stockOf(admin, id)).isEqualTo(13);

        assertThat(adjust(admin, id, "REMOVE", 4, "Count correction").status()).isEqualTo(200);
        assertThat(adjust(admin, id, "SET", 2, "Recount").status()).isEqualTo(200);
        assertThat(stockOf(admin, id)).isEqualTo(2);

        var history = admin.get("/api/admin/stock/" + id + "/history");
        assertThat(history.status()).isEqualTo(200);
        // Newest first; the first row is the stock the Product was created with.
        assertThat((java.util.List<Integer>) JsonPath.read(history.body(), "$.items[*].delta"))
                .containsExactly(-7, -4, 10, 3);
        assertThat((java.util.List<Integer>) JsonPath.read(history.body(), "$.items[*].stockAfter"))
                .containsExactly(2, 9, 13, 3);
        assertThat((java.util.List<String>) JsonPath.read(history.body(), "$.items[*].reason"))
                .containsExactly("Recount", "Count correction", "Restock from workshop", "Product created");
        assertThat((Integer) JsonPath.read(history.body(), "$.total")).isEqualTo(4);
    }

    @Test
    void anAdjustmentNeverLeavesAnInvalidStockOrAMissingReason() throws Exception {
        var admin = admin();
        var id = product(admin, ",\"stock\":3");

        assertThat(adjust(admin, id, "REMOVE", 4, "Too many").status()).isEqualTo(400);
        assertThat(adjust(admin, id, "ADD", 1, "   ").status()).isEqualTo(400);
        assertThat(adjust(admin, id, "ADD", 0, "Nothing").status()).isEqualTo(400);
        assertThat(adjust(admin, id, "SET", 3, "Same").status()).isEqualTo(400);
        assertThat(adjust(admin, id, "ADD", 100001, "Too big").status()).isEqualTo(400);
        assertThat(admin.post("/api/admin/stock/" + id + "/adjustments",
                "{\"action\":\"BURN\",\"quantity\":1,\"reason\":\"x\"}").status()).isEqualTo(400);
        assertThat(adjust(admin, UUID.randomUUID().toString(), "ADD", 1, "Unknown").status()).isEqualTo(404);

        assertThat(stockOf(admin, id)).isEqualTo(3);
        var history = admin.get("/api/admin/stock/" + id + "/history");
        assertThat((Integer) JsonPath.read(history.body(), "$.total")).isEqualTo(1);
    }

    @Test
    void ordersAndCancellationsAreWrittenToTheHistory() throws Exception {
        var admin = admin();
        var id = product(admin, ",\"stock\":5");
        var shopper = customer("history-buyer@example.test");

        assertThat(place(shopper, id, 2)).isEqualTo(201);
        var orders = admin.get("/api/admin/orders");
        java.util.List<String> mine = JsonPath.read(orders.body(),
                "$.items[?(@.customerEmail=='history-buyer@example.test')].orderId");
        String orderId = mine.get(0);
        assertThat(admin.put("/api/admin/orders/" + orderId + "/status", "{\"status\":\"CANCELLED\"}").status())
                .isEqualTo(200);

        var history = admin.get("/api/admin/stock/" + id + "/history");
        assertThat((java.util.List<Integer>) JsonPath.read(history.body(), "$.items[*].delta"))
                .containsExactly(2, -2, 5);
        assertThat((String) JsonPath.read(history.body(), "$.items[0].reason"))
                .startsWith("Order SK-").endsWith(" cancelled");
        assertThat((String) JsonPath.read(history.body(), "$.items[1].reason")).startsWith("Order SK-");
    }

    @Test
    void theHistoryIsPagedAndOnlyTheAdministratorCanReachStockAdministration() throws Exception {
        var admin = admin();
        var id = product(admin, ",\"stock\":1");
        for (int index = 0; index < 3; index++) {
            assertThat(adjust(admin, id, "ADD", 1, "Step " + index).status()).isEqualTo(200);
        }

        var page = admin.get("/api/admin/stock/" + id + "/history?size=2&page=2");
        assertThat((Integer) JsonPath.read(page.body(), "$.total")).isEqualTo(4);
        assertThat((java.util.List<Integer>) JsonPath.read(page.body(), "$.items[*].stockAfter"))
                .containsExactly(2, 1);
        assertThat(admin.get("/api/admin/stock/" + id + "/history?size=51").status()).isEqualTo(400);

        var shopper = customer("not-admin-stock@example.test");
        assertThat(adjust(shopper, id, "ADD", 1, "Nope").status()).isEqualTo(403);
        assertThat(shopper.get("/api/admin/stock/" + id + "/history").status()).isEqualTo(403);
        assertThat(shopper.get("/api/admin/stock/settings").status()).isEqualTo(403);
        assertThat(stockOf(admin, id)).isEqualTo(4);
    }

    @Test
    void theLowStockThresholdIsASettingAndMarksProductsAsRunningLow() throws Exception {
        var admin = admin();
        var id = product(admin, ",\"stock\":8");
        try {
            assertThat((Integer) JsonPath.read(admin.get("/api/admin/stock/settings").body(), "$.lowStockThreshold"))
                    .isEqualTo(5);
            assertThat((Boolean) JsonPath.read(admin.get("/api/products/" + id).body(), "$.lowStock")).isFalse();

            assertThat(admin.put("/api/admin/stock/settings", "{\"lowStockThreshold\":10}").status()).isEqualTo(200);
            assertThat((Boolean) JsonPath.read(admin.get("/api/products/" + id).body(), "$.lowStock")).isTrue();

            assertThat(admin.put("/api/admin/stock/settings", "{\"lowStockThreshold\":-1}").status()).isEqualTo(400);
            assertThat(admin.put("/api/admin/stock/settings", "{}").status()).isEqualTo(400);

            // Sold out is its own state, not "running low".
            assertThat(adjust(admin, id, "SET", 0, "Sold").status()).isEqualTo(200);
            assertThat((Boolean) JsonPath.read(admin.get("/api/products/" + id).body(), "$.lowStock")).isFalse();
        } finally {
            admin.put("/api/admin/stock/settings", "{\"lowStockThreshold\":5}");
        }
    }
}
