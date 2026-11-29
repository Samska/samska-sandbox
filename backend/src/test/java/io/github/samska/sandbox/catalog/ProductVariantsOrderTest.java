package io.github.samska.sandbox.catalog;

import java.util.List;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import io.github.samska.sandbox.support.EnforcedApplication;
import io.github.samska.sandbox.support.EnforcedApplication.Client;

import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_EMAIL;
import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_PASSWORD;
import static io.github.samska.sandbox.support.TestAddresses.ADDRESS_MEMBER;
import static org.assertj.core.api.Assertions.assertThat;

/** SS-135 against the real database: a variant line is stored, consumed, shown and restocked per variant. */
class ProductVariantsOrderTest {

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

    private static String createTee(Client admin) throws Exception {
        var reply = admin.post("/api/products", "{\"name\":\"Tee " + UUID.randomUUID()
                + "\",\"description\":\"Synthetic\",\"price\":20.00,\"variants\":["
                + "{\"size\":\"M\",\"colour\":\"Signal\",\"stock\":6,\"priceDelta\":0},"
                + "{\"size\":\"L\",\"colour\":\"Navy\",\"stock\":3,\"priceDelta\":2.00}]}");
        assertThat(reply.status()).as(reply.body()).isEqualTo(201);
        return reply.body();
    }

    @Test
    void anOrderTakesStockFromTheVariantAndACancellationGivesItBack() throws Exception {
        var admin = admin();
        var tee = createTee(admin);
        String id = JsonPath.read(tee, "$.id");
        String navy = JsonPath.read(tee, "$.variants[1].id");
        var shopper = app.customer("variant-buyer@example.test");

        var cart = shopper.post("/api/cart/items",
                "{\"productId\":\"" + id + "\",\"variantId\":\"" + navy + "\",\"quantity\":2}");
        assertThat(cart.status()).as(cart.body()).isEqualTo(200);
        int revision = JsonPath.read(cart.body(), "$.revision");
        var placed = shopper.post("/api/orders", "{\"requestId\":\"" + UUID.randomUUID()
                + "\",\"cartRevision\":" + revision + "," + ADDRESS_MEMBER + "}");
        assertThat(placed.status()).as(placed.body()).isEqualTo(201);
        assertThat((String) JsonPath.read(placed.body(), "$.items[0].variant")).isEqualTo("L / Navy");
        assertThat(((Number) JsonPath.read(placed.body(), "$.items[0].unitPrice")).doubleValue()).isEqualTo(22.0);

        var after = shopper.get("/api/products/" + id).body();
        assertThat((int) JsonPath.read(after, "$.variants[1].stock")).isEqualTo(1);
        assertThat((int) JsonPath.read(after, "$.variants[0].stock")).isEqualTo(6);
        assertThat((int) JsonPath.read(after, "$.stock")).isEqualTo(7);

        String orderId = JsonPath.read(placed.body(), "$.orderId");
        assertThat(admin.put("/api/admin/orders/" + orderId + "/status", "{\"status\":\"CANCELLED\"}").status())
                .isEqualTo(200);

        var restocked = shopper.get("/api/products/" + id).body();
        assertThat((int) JsonPath.read(restocked, "$.variants[1].stock")).isEqualTo(3);
        var history = admin.get("/api/admin/stock/" + navy + "/history").body();
        assertThat((List<Integer>) JsonPath.read(history, "$.items[*].delta")).containsExactly(2, -2, 3);
    }

    @Test
    void theLastUnitsOfAVariantAreNotSoldTwiceAndTheCartRemembersTheLine() throws Exception {
        var admin = admin();
        var tee = createTee(admin);
        String id = JsonPath.read(tee, "$.id");
        String navy = JsonPath.read(tee, "$.variants[1].id");
        var first = app.customer("variant-one@example.test");
        var second = app.customer("variant-two@example.test");

        var line = "{\"productId\":\"" + id + "\",\"variantId\":\"" + navy + "\",\"quantity\":3}";
        var cartOne = first.post("/api/cart/items", line);
        var cartTwo = second.post("/api/cart/items", line);
        assertThat(cartOne.status()).isEqualTo(200);
        assertThat(cartTwo.status()).isEqualTo(200);
        assertThat((String) JsonPath.read(first.get("/api/cart").body(), "$.items[0].variant"))
                .isEqualTo("L / Navy");

        int revisionOne = JsonPath.read(cartOne.body(), "$.revision");
        int revisionTwo = JsonPath.read(cartTwo.body(), "$.revision");
        assertThat(first.post("/api/orders", "{\"requestId\":\"" + UUID.randomUUID()
                + "\",\"cartRevision\":" + revisionOne + "," + ADDRESS_MEMBER + "}").status()).isEqualTo(201);
        assertThat(second.post("/api/orders", "{\"requestId\":\"" + UUID.randomUUID()
                + "\",\"cartRevision\":" + revisionTwo + "," + ADDRESS_MEMBER + "}").status()).isEqualTo(409);
        assertThat((int) JsonPath.read(admin.get("/api/products/" + id).body(), "$.variants[1].stock")).isZero();
    }

    @Test
    void aVariantProductCannotBeAddedWithoutAVariant() throws Exception {
        var admin = admin();
        String id = JsonPath.read(createTee(admin), "$.id");
        var shopper = app.customer("variant-none@example.test");

        var reply = shopper.post("/api/cart/items", "{\"productId\":\"" + id + "\",\"quantity\":1}");

        assertThat(reply.status()).isEqualTo(400);
        assertThat((String) JsonPath.read(reply.body(), "$.code")).isEqualTo("variant-required");
    }
}
