package io.github.samska.sandbox.discount;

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

/** SS-134 against the real database: the Order stores the discount and a code is redeemed atomically. */
class DiscountOrderTest {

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

    private static String product(Client admin) throws Exception {
        var reply = admin.post("/api/products", "{\"name\":\"Mug " + UUID.randomUUID()
                + "\",\"description\":\"Synthetic\",\"price\":20.00,\"stock\":50}");
        assertThat(reply.status()).as(reply.body()).isEqualTo(201);
        return JsonPath.read(reply.body(), "$.id");
    }

    private static int used(String list, String code) {
        java.util.List<Integer> found = JsonPath.read(list, "$[?(@.code=='" + code + "')].used");
        return found.get(0);
    }

    private static String newCode() {
        return "T" + UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();
    }

    private static void createCode(Client admin, String code, String kind, String value, String limit)
            throws Exception {
        var reply = admin.post("/api/admin/discount-codes", "{\"code\":\"" + code + "\",\"kind\":\"" + kind
                + "\",\"value\":" + value + ",\"usageLimit\":" + limit + ",\"active\":true}");
        assertThat(reply.status()).as(reply.body()).isEqualTo(201);
    }

    private static int cartWithCode(Client shopper, String productId, String code, int quantity) throws Exception {
        var cart = shopper.post("/api/cart/items", "{\"productId\":\"" + productId + "\",\"quantity\":" + quantity + "}");
        assertThat(cart.status()).as(cart.body()).isEqualTo(200);
        var applied = shopper.put("/api/cart/discount", "{\"code\":\"" + code + "\"}");
        assertThat(applied.status()).as(applied.body()).isEqualTo(200);
        return JsonPath.read(applied.body(), "$.revision");
    }

    private static String order(Client shopper, int revision) throws Exception {
        var placed = shopper.post("/api/orders", "{\"requestId\":\"" + UUID.randomUUID()
                + "\",\"cartRevision\":" + revision + "," + ADDRESS_MEMBER + "}");
        assertThat(placed.status()).as(placed.body()).isEqualTo(201);
        return placed.body();
    }

    @Test
    void theOrderStoresTheCodeTheAmountAndTheDiscountedTotal() throws Exception {
        var admin = admin();
        String id = product(admin);
        String code = newCode();
        createCode(admin, code, "PERCENT", "10", "null");
        var shopper = app.customer("discount-buyer@example.test");

        var body = order(shopper, cartWithCode(shopper, id, code, 2));

        assertThat((String) JsonPath.read(body, "$.discountCode")).isEqualTo(code);
        assertThat(((Number) JsonPath.read(body, "$.subtotal")).doubleValue()).isEqualTo(40.0);
        assertThat(((Number) JsonPath.read(body, "$.discount")).doubleValue()).isEqualTo(4.0);
        assertThat(((Number) JsonPath.read(body, "$.total")).doubleValue()).isEqualTo(36.0);
        var cart = shopper.get("/api/cart").body();
        assertThat((Object) JsonPath.read(cart, "$.discountCode")).isNull();
        var list = admin.get("/api/admin/discount-codes").body();
        assertThat(used(list, code)).isEqualTo(1);
    }

    @Test
    void aCodeWithOneUseLeftServesOnlyOneOfTwoCompetingOrders() throws Exception {
        var admin = admin();
        String id = product(admin);
        String code = newCode();
        createCode(admin, code, "FIXED", "5.00", "1");
        var first = app.customer("code-one@example.test");
        var second = app.customer("code-two@example.test");
        int revisionOne = cartWithCode(first, id, code, 1);
        int revisionTwo = cartWithCode(second, id, code, 1);

        order(first, revisionOne);
        var rejected = second.post("/api/orders", "{\"requestId\":\"" + UUID.randomUUID()
                + "\",\"cartRevision\":" + revisionTwo + "," + ADDRESS_MEMBER + "}");

        assertThat(rejected.status()).isEqualTo(409);
        assertThat((String) JsonPath.read(rejected.body(), "$.code")).isEqualTo("discount-used-up");
        var list = admin.get("/api/admin/discount-codes").body();
        assertThat(used(list, code)).isEqualTo(1);
    }

    @Test
    void aCancelledOrderDoesNotReturnTheUse() throws Exception {
        var admin = admin();
        String id = product(admin);
        String code = newCode();
        createCode(admin, code, "FIXED", "5.00", "1");
        var shopper = app.customer("code-cancel@example.test");
        var body = order(shopper, cartWithCode(shopper, id, code, 1));
        String orderId = JsonPath.read(body, "$.orderId");

        assertThat(admin.put("/api/admin/orders/" + orderId + "/status", "{\"status\":\"CANCELLED\"}").status())
                .isEqualTo(200);

        var list = admin.get("/api/admin/discount-codes").body();
        assertThat(used(list, code)).isEqualTo(1);
    }

    @Test
    void aTamperedTotalInTheRequestIsIgnored() throws Exception {
        var admin = admin();
        String id = product(admin);
        String code = newCode();
        createCode(admin, code, "PERCENT", "50", "null");
        var shopper = app.customer("code-tamper@example.test");
        int revision = cartWithCode(shopper, id, code, 1);

        var placed = shopper.post("/api/orders", "{\"requestId\":\"" + UUID.randomUUID()
                + "\",\"cartRevision\":" + revision + ",\"total\":0.01,\"discount\":19.99," + ADDRESS_MEMBER + "}");

        assertThat(placed.status()).as(placed.body()).isIn(201, 400);
        if (placed.status() == 201) {
            assertThat(((Number) JsonPath.read(placed.body(), "$.total")).doubleValue()).isEqualTo(10.0);
        }
    }
}
