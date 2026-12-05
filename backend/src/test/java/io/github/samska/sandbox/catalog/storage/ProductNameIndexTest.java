package io.github.samska.sandbox.catalog.storage;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import io.github.samska.sandbox.support.EnforcedApplication;

import static org.assertj.core.api.Assertions.assertThat;

/** The name-order index exists and the planner uses it for the Market's default page (SS-161); runs in CI. */
class ProductNameIndexTest {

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
    void theDefaultPageReadsTheIndexInsteadOfSortingEveryProduct() {
        var jdbc = app.context().getBean(JdbcTemplate.class);
        jdbc.execute("""
                INSERT INTO products (product_id, name, description, price)
                SELECT gen_random_uuid(), 'Index probe ' || g, 'probe', 10 FROM generate_series(1, 20000) g
                """);
        jdbc.execute("ANALYZE products");
        try {
            var plan = String.join("\n", jdbc.queryForList(
                    "EXPLAIN SELECT p.product_id FROM products p ORDER BY lower(p.name), p.position LIMIT 8",
                    String.class));
            assertThat(plan).contains("products_name_sort");
        } finally {
            jdbc.execute("DELETE FROM products WHERE description = 'probe'");
        }
    }
}
