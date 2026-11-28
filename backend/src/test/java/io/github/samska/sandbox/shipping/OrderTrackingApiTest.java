package io.github.samska.sandbox.shipping;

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

class OrderTrackingApiTest {

    private static EnforcedApplication freshOrders;

    @BeforeAll
    static void start() {
        freshOrders = EnforcedApplication.start();
    }

    @AfterAll
    static void stop() {
        freshOrders.close();
    }

    private static Client customer(EnforcedApplication app, String email) throws Exception {
        return app.customer(email);
    }

    private static String product(EnforcedApplication app, String name, String price) throws Exception {
        var admin = app.client();
        assertThat(admin.post("/api/auth/login",
                "{\"email\":\"" + ADMIN_EMAIL + "\",\"password\":\"" + ADMIN_PASSWORD + "\"}").status()).isEqualTo(200);
        var reply = admin.post("/api/products",
                "{\"name\":\"" + name + "\",\"description\":\"Synthetic\",\"price\":" + price + "}");
        return JsonPath.read(reply.body(), "$.id");
    }

    /** Adds the Product and places the Order; returns its ID. */
    private static String order(Client client, String productId, int quantity) throws Exception {
        var cart = client.post("/api/cart/items", "{\"productId\":\"" + productId + "\",\"quantity\":" + quantity + "}");
        int revision = JsonPath.read(cart.body(), "$.revision");
        var created = client.post("/api/orders", "{\"requestId\":\"" + UUID.randomUUID()
                + "\",\"cartRevision\":" + revision + "," + ADDRESS_MEMBER + "}");
        assertThat(created.status()).isEqualTo(201);
        return JsonPath.read(created.body(), "$.orderId");
    }

    @Test
    void anAccountWithNoOrdersHasAnEmptyHistory() throws Exception {
        var client = customer(freshOrders, "empty-history@example.test");

        var reply = client.get("/api/orders");

        assertThat(reply.status()).isEqualTo(200);
        assertThat((java.util.List<Object>) JsonPath.read(reply.body(), "$.items")).isEmpty();
        assertThat((Integer) JsonPath.read(reply.body(), "$.total")).isZero();
    }

    @Test
    void listsOwnOrdersNewestFirstAndTracksANewShipment() throws Exception {
        var product = product(freshOrders, "Tracked Mug", "10.00");
        var client = customer(freshOrders, "history@example.test");
        var first = order(client, product, 1);
        client.delete("/api/cart/items/" + product);
        var second = order(client, product, 3);

        var history = client.get("/api/orders");
        assertThat(history.status()).isEqualTo(200);
        assertThat((java.util.List<String>) JsonPath.read(history.body(), "$.items[*].orderId"))
                .containsExactly(second, first);
        assertThat((Integer) JsonPath.read(history.body(), "$.items[0].itemCount")).isEqualTo(1);
        assertThat(((Number) JsonPath.read(history.body(), "$.items[0].total")).doubleValue()).isEqualTo(30.0);
        assertThat((String) JsonPath.read(history.body(), "$.items[0].orderNumber")).matches("SK-\\d{6}");
        assertThat((String) JsonPath.read(history.body(), "$.items[0].status")).isEqualTo("PLACED");

        var shipment = client.get("/api/orders/" + second + "/shipment");
        assertThat(shipment.status()).isEqualTo(200);
        assertThat((String) JsonPath.read(shipment.body(), "$.status")).isEqualTo("PLACED");
        assertThat(shipment.body()).doesNotContain("courier").doesNotContain("trackingCode");
        assertThat((java.util.List<String>) JsonPath.read(shipment.body(), "$.steps[*].code"))
                .containsExactly("PLACED", "PACKED", "SHIPPED", "DELIVERED");
        assertThat((java.util.List<Boolean>) JsonPath.read(shipment.body(), "$.steps[*].done"))
                .containsExactly(true, false, false, false);
    }

    private static Client admin(EnforcedApplication app) throws Exception {
        var admin = app.client();
        assertThat(admin.post("/api/auth/login",
                "{\"email\":\"" + ADMIN_EMAIL + "\",\"password\":\"" + ADMIN_PASSWORD + "\"}").status()).isEqualTo(200);
        return admin;
    }

    private static int stockOf(Client client, String productId) throws Exception {
        return JsonPath.read(client.get("/api/products/" + productId).body(), "$.stock");
    }

    private static int setStatus(Client admin, String orderId, String status) throws Exception {
        return admin.put("/api/admin/orders/" + orderId + "/status", "{\"status\":\"" + status + "\"}").status();
    }

    @Test
    void theAdministratorMovesAnOrderAndTheCustomerSeesTheRealTimeline() throws Exception {
        var product = product(freshOrders, "Moving Mug", "8.00");
        var client = customer(freshOrders, "moving@example.test");
        var id = order(client, product, 1);
        var admin = admin(freshOrders);

        assertThat(setStatus(admin, id, "PACKED")).isEqualTo(200);
        assertThat(setStatus(admin, id, "SHIPPED")).isEqualTo(200);

        var shipment = client.get("/api/orders/" + id + "/shipment");
        assertThat((String) JsonPath.read(shipment.body(), "$.status")).isEqualTo("SHIPPED");
        assertThat((java.util.List<String>) JsonPath.read(shipment.body(), "$.steps[*].code"))
                .containsExactly("PLACED", "PACKED", "SHIPPED", "DELIVERED");
        assertThat((java.util.List<Boolean>) JsonPath.read(shipment.body(), "$.steps[*].done"))
                .containsExactly(true, true, true, false);
        assertThat((Object) JsonPath.read(shipment.body(), "$.steps[3].at")).isNull();
        assertThat((String) JsonPath.read(client.get("/api/orders").body(), "$.items[0].status")).isEqualTo("SHIPPED");

        assertThat(setStatus(admin, id, "DELIVERED")).isEqualTo(200);
        assertThat((String) JsonPath.read(client.get("/api/orders/" + id + "/shipment").body(), "$.status"))
                .isEqualTo("DELIVERED");
    }

    @Test
    void theAddressAndNoteAreStoredShownToTheCustomerAndAdminAndRememberedForTheNextOrder() throws Exception {
        var product = product(freshOrders, "Addressed Mug", "6.00");
        var client = customer(freshOrders, "addressed@example.test");
        assertThat(client.get("/api/orders/last-address").status()).as("no Order yet").isEqualTo(204);

        var cart = client.post("/api/cart/items", "{\"productId\":\"" + product + "\",\"quantity\":1}");
        int revision = JsonPath.read(cart.body(), "$.revision");
        var placed = client.post("/api/orders", "{\"requestId\":\"" + UUID.randomUUID() + "\",\"cartRevision\":"
                + revision + "," + ADDRESS_MEMBER + ",\"note\":\"  Leave with the neighbour.  \"}");
        assertThat(placed.status()).isEqualTo(201);
        assertThat((String) JsonPath.read(placed.body(), "$.shippingAddress.fullName")).isEqualTo("Test Buyer");
        assertThat((String) JsonPath.read(placed.body(), "$.shippingAddress.postalCode")).isEqualTo("12345");
        assertThat((String) JsonPath.read(placed.body(), "$.note")).isEqualTo("Leave with the neighbour.");
        String orderId = JsonPath.read(placed.body(), "$.orderId");

        var read = client.get("/api/orders/" + orderId);
        assertThat((String) JsonPath.read(read.body(), "$.shippingAddress.city")).isEqualTo("Exampleville");
        var tracking = client.get("/api/orders/" + orderId + "/shipment");
        assertThat((String) JsonPath.read(tracking.body(), "$.shippingAddress.line")).isEqualTo("1 Example Street");
        assertThat((String) JsonPath.read(tracking.body(), "$.note")).isEqualTo("Leave with the neighbour.");

        var listed = admin(freshOrders).get("/api/admin/orders?q=" + JsonPath.read(placed.body(), "$.orderNumber"));
        assertThat((java.util.List<String>) JsonPath.read(listed.body(),
                "$.items[?(@.orderId=='" + orderId + "')].shippingAddress.country")).containsExactly("Testland");
        assertThat((java.util.List<String>) JsonPath.read(listed.body(),
                "$.items[?(@.orderId=='" + orderId + "')].note")).containsExactly("Leave with the neighbour.");

        var remembered = client.get("/api/orders/last-address");
        assertThat(remembered.status()).isEqualTo(200);
        assertThat((String) JsonPath.read(remembered.body(), "$.fullName")).isEqualTo("Test Buyer");
        assertThat(customer(freshOrders, "someone-else@example.test").get("/api/orders/last-address").status())
                .as("another account's address is never shown").isEqualTo(204);
    }

    @Test
    void anOrderWithoutAValidAddressOrWithALongNoteIsRefusedAndStoresNothing() throws Exception {
        var product = product(freshOrders, "Refused Mug", "6.00");
        var client = customer(freshOrders, "refused@example.test");
        var cart = client.post("/api/cart/items", "{\"productId\":\"" + product + "\",\"quantity\":1}");
        int revision = JsonPath.read(cart.body(), "$.revision");
        var head = "{\"requestId\":\"" + UUID.randomUUID() + "\",\"cartRevision\":" + revision;

        assertThat(client.post("/api/orders", head + "}").status()).as("no address").isEqualTo(400);
        assertThat(client.post("/api/orders", head + ",\"address\":{\"fullName\":\"A\"}}").status())
                .as("incomplete address").isEqualTo(400);
        assertThat(client.post("/api/orders", head + "," + ADDRESS_MEMBER.replace("12345", "!!") + "}").status())
                .as("bad postal code").isEqualTo(400);
        assertThat(client.post("/api/orders", head + "," + ADDRESS_MEMBER + ",\"note\":\""
                + "n".repeat(201) + "\"}").status()).as("long note").isEqualTo(400);
        assertThat(JsonPath.<Integer>read(client.get("/api/orders").body(), "$.total")).isZero();
        assertThat(JsonPath.<Integer>read(client.get("/api/cart").body(), "$.items.length()")).isEqualTo(1);
    }

    @Test
    void anAdministratorCanCorrectAStatusButNotRepeatItOrChangeACancelledOrder() throws Exception {
        var product = product(freshOrders, "Corrected Mug", "8.00");
        var id = order(customer(freshOrders, "corrected@example.test"), product, 1);
        var admin = admin(freshOrders);

        assertThat(setStatus(admin, id, "SHIPPED")).isEqualTo(200);
        assertThat(setStatus(admin, id, "SHIPPED")).isEqualTo(409);
        assertThat(setStatus(admin, id, "PACKED")).isEqualTo(200);
        assertThat(setStatus(admin, id, "CANCELLED")).isEqualTo(200);
        assertThat(setStatus(admin, id, "PACKED")).isEqualTo(409);
        assertThat(setStatus(admin, id, "NOT_A_STATUS")).isEqualTo(400);
        assertThat(setStatus(admin, UUID.randomUUID().toString(), "PACKED")).isEqualTo(404);
        assertThat(admin.put("/api/admin/orders/" + id + "/status", "{}").status()).isEqualTo(400);
    }

    @Test
    void cancellingReturnsTheUnitsToStockOnce() throws Exception {
        var admin = admin(freshOrders);
        var reply = admin.post("/api/products",
                "{\"name\":\"Stocked Mug\",\"description\":\"Synthetic\",\"price\":5,\"stock\":10}");
        String product = JsonPath.read(reply.body(), "$.id");
        var buyer = customer(freshOrders, "stocked@example.test");
        var id = order(buyer, product, 3);
        assertThat(stockOf(admin, product)).isEqualTo(7);

        assertThat(setStatus(admin, id, "CANCELLED")).isEqualTo(200);
        assertThat(stockOf(admin, product)).isEqualTo(10);

        assertThat(setStatus(admin, id, "CANCELLED")).isEqualTo(409);
        assertThat(stockOf(admin, product)).isEqualTo(10);
        var customerView = buyer.get("/api/orders/" + id + "/shipment");
        assertThat((String) JsonPath.read(customerView.body(), "$.status")).isEqualTo("CANCELLED");
        assertThat((java.util.List<String>) JsonPath.read(customerView.body(), "$.steps[*].code"))
                .containsExactly("PLACED", "CANCELLED");
    }

    @Test
    void theAdministratorListsEveryOrderAndFiltersByStatus() throws Exception {
        var product = product(freshOrders, "Listed Mug", "6.00");
        var placed = order(customer(freshOrders, "listed-a@example.test"), product, 2);
        var packed = order(customer(freshOrders, "listed-b@example.test"), product, 1);
        var admin = admin(freshOrders);
        assertThat(setStatus(admin, packed, "PACKED")).isEqualTo(200);

        var all = admin.get("/api/admin/orders");
        assertThat(all.status()).isEqualTo(200);
        assertThat((java.util.List<String>) JsonPath.read(all.body(), "$.items[*].orderId")).contains(placed, packed);
        assertThat((java.util.List<String>) JsonPath.read(all.body(), "$.items[?(@.orderId=='" + placed + "')].customerEmail"))
                .containsExactly("listed-a@example.test");
        assertThat((java.util.List<Object>) JsonPath.read(all.body(), "$.items[?(@.orderId=='" + placed + "')].lines[0].name"))
                .containsExactly("Listed Mug");

        var onlyPacked = admin.get("/api/admin/orders?status=PACKED");
        assertThat((java.util.List<String>) JsonPath.read(onlyPacked.body(), "$.items[*].status")).containsOnly("PACKED");
        assertThat((java.util.List<String>) JsonPath.read(onlyPacked.body(), "$.items[*].orderId"))
                .contains(packed).doesNotContain(placed);
        assertThat(admin.get("/api/admin/orders?status=NOPE").status()).isEqualTo(400);
    }

    @Test
    void onlyAnAdministratorCanListOrdersOrChangeTheirStatus() throws Exception {
        var product = product(freshOrders, "Guarded Mug", "6.00");
        var owner = customer(freshOrders, "guarded@example.test");
        var id = order(owner, product, 1);

        assertThat(owner.get("/api/admin/orders").status()).isEqualTo(403);
        assertThat(setStatus(owner, id, "DELIVERED")).isEqualTo(403);
        assertThat(freshOrders.client().get("/api/admin/orders").status()).isEqualTo(401);
        assertThat((String) JsonPath.read(owner.get("/api/orders/" + id + "/shipment").body(), "$.status"))
                .isEqualTo("PLACED");
    }

    @Test
    void otherAccountsAndVisitorsCannotSeeAnOrderOrItsShipment() throws Exception {
        var product = product(freshOrders, "Private Mug", "4.00");
        var owner = customer(freshOrders, "owner@example.test");
        var id = order(owner, product, 1);
        var stranger = customer(freshOrders, "stranger@example.test");

        assertThat(stranger.get("/api/orders/" + id + "/shipment").status()).isEqualTo(404);
        var strangerOrders = stranger.get("/api/orders").body();
        assertThat((java.util.List<Object>) JsonPath.read(strangerOrders, "$.items")).isEmpty();
        assertThat(((Number) JsonPath.read(strangerOrders, "$.total")).longValue()).isZero();
        assertThat(freshOrders.client().get("/api/orders").status()).isEqualTo(401);
        assertThat(freshOrders.client().get("/api/orders/" + id + "/shipment").status()).isEqualTo(401);
        assertThat(owner.get("/api/orders/" + UUID.randomUUID() + "/shipment").status()).isEqualTo(404);
        assertThat(owner.get("/api/orders/not-a-uuid/shipment").status()).isEqualTo(400);
    }
}
