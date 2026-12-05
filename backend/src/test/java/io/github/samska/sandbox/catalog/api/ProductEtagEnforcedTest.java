package io.github.samska.sandbox.catalog.api;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import io.github.samska.sandbox.support.EnforcedApplication;

import static org.assertj.core.api.Assertions.assertThat;

/** The real security chain and database: Product reads revalidate with an ETag, personal data stays no-store (SS-162). */
class ProductEtagEnforcedTest {

    private static EnforcedApplication app;

    @BeforeAll
    static void start() {
        app = EnforcedApplication.start();
    }

    @AfterAll
    static void stop() {
        app.close();
    }

    @Test
    void anonymousProductReadsRevalidateWithAnEtag() throws Exception {
        var client = app.client();
        var first = client.get("/api/products?size=5");
        assertThat(first.status()).isEqualTo(200);
        var etag = first.raw().headers().firstValue("ETag").orElseThrow();
        assertThat(first.raw().headers().firstValue("Cache-Control")).contains("no-cache");

        var repeat = client.getIfNoneMatch("/api/products?size=5", etag);
        assertThat(repeat.status()).isEqualTo(304);
        assertThat(repeat.body()).isEmpty();
    }

    @Test
    void signedInDataStaysNoStoreAndUntagged() throws Exception {
        var client = app.customer("etag-" + java.util.UUID.randomUUID() + "@samska.test");
        var cart = client.get("/api/cart");
        assertThat(cart.status()).isEqualTo(200);
        assertThat(cart.raw().headers().firstValue("ETag")).isEmpty();
        assertThat(cart.raw().headers().firstValue("Cache-Control").orElse("")).contains("no-store");
    }
}
