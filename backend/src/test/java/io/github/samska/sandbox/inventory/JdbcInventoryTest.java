package io.github.samska.sandbox.inventory;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import io.github.samska.sandbox.inventory.application.InsufficientStockException;
import io.github.samska.sandbox.inventory.application.Inventory;
import io.github.samska.sandbox.inventory.application.UnknownStockException;
import io.github.samska.sandbox.paging.PageRequest;
import io.github.samska.sandbox.inventory.storage.JdbcInventory;
import io.github.samska.sandbox.support.PostgresTestSupport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
class JdbcInventoryTest extends PostgresTestSupport {

    @Autowired
    private Inventory inventory;

    @Autowired
    private JdbcTemplate jdbc;

    @BeforeEach
    void reset() {
        jdbc.execute("TRUNCATE TABLE stock_levels, stock_movements");
    }

    private static List<StockLine> lines(UUID product, int quantity) {
        return List.of(new StockLine(product, quantity));
    }

    private UUID stocked(int onHand) {
        var id = UUID.randomUUID();
        inventory.setOnHand(id, onHand, "test");
        return id;
    }

    @Test
    void usesTheProductionJdbcImplementation() {
        assertThat(inventory).isInstanceOf(JdbcInventory.class);
    }

    @Test
    void reportsUnitsOnHandAndNoneForAnUnknownProduct() {
        var id = stocked(7);

        assertThat(inventory.available(id)).isEqualTo(7);
        assertThat(inventory.available(UUID.randomUUID())).isZero();
        assertThat(inventory.available(List.of())).isEmpty();
    }

    @Test
    void validatesTheStockRange() {
        var id = UUID.randomUUID();
        assertThatThrownBy(() -> inventory.setOnHand(id, -1, "test")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> inventory.setOnHand(id, Inventory.MAX_ON_HAND + 1, "test"))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void consumingTakesUnitsOutForGood() {
        var id = stocked(5);

        inventory.consume(lines(id, 2), "test");

        assertThat(inventory.available(id)).isEqualTo(3);
        assertThat(jdbc.queryForObject("SELECT on_hand FROM stock_levels WHERE product_id = ?", Integer.class, id))
                .isEqualTo(3);
    }

    @Test
    void refusesToConsumeMoreThanIsOnHand() {
        var id = stocked(2);

        assertThatThrownBy(() -> inventory.consume(lines(id, 3), "test"))
                .isInstanceOfSatisfying(InsufficientStockException.class, exception -> {
                    assertThat(exception.productId()).isEqualTo(id);
                    assertThat(exception.available()).isEqualTo(2);
                });
        assertThat(inventory.available(id)).isEqualTo(2);
    }

    @Test
    void aRefusedConsumptionTakesNothingFromTheOtherLinesOfTheTransaction() {
        var plenty = stocked(10);
        var scarce = stocked(1);

        assertThatThrownBy(() -> inventory.consume(List.of(new StockLine(plenty, 4), new StockLine(scarce, 2)), "test"))
                .isInstanceOf(InsufficientStockException.class);
        assertThat(inventory.available(plenty)).isEqualTo(10);
        assertThat(inventory.available(scarce)).isEqualTo(1);
    }

    @Test
    void removingAProductForgetsItsStock() {
        var id = stocked(3);

        inventory.remove(id);

        assertThat(inventory.available(id)).isZero();
    }

    @Test
    void concurrentConsumptionNeverDrivesStockBelowZero() throws Exception {
        var id = stocked(3);
        int buyers = 10;
        var barrier = new CyclicBarrier(buyers);
        var executor = Executors.newFixedThreadPool(buyers);
        try {
            List<Callable<Boolean>> tasks = new ArrayList<>();
            for (int index = 0; index < buyers; index++) {
                tasks.add(() -> {
                    barrier.await();
                    try {
                        inventory.consume(lines(id, 1), "test");
                        return true;
                    } catch (InsufficientStockException exception) {
                        return false;
                    }
                });
            }
            var consumed = 0;
            for (var future : executor.invokeAll(tasks)) {
                if (future.get()) {
                    consumed++;
                }
            }
            assertThat(consumed).isEqualTo(3);
            assertThat(jdbc.queryForObject("SELECT on_hand FROM stock_levels WHERE product_id = ?", Integer.class, id))
                    .isZero();
        } finally {
            executor.shutdownNow();
            executor.awaitTermination(5, TimeUnit.SECONDS);
        }
    }

    @Test
    void anAdjustmentChangesTheStockAndWritesTheHistoryRowTogether() {
        var id = stocked(3);

        var movement = inventory.adjust(id, StockAction.ADD, 10, "  Restock  ");

        assertThat(movement.delta()).isEqualTo(10);
        assertThat(movement.stockAfter()).isEqualTo(13);
        assertThat(movement.reason()).isEqualTo("Restock");
        assertThat(inventory.available(id)).isEqualTo(13);
        var history = inventory.history(id, new PageRequest(1, 10));
        assertThat(history.items()).extracting(StockMovement::delta).containsExactly(10, 3);
    }

    @Test
    void aRefusedAdjustmentChangesNothingAndWritesNothing() {
        var id = stocked(3);

        assertThatThrownBy(() -> inventory.adjust(id, StockAction.REMOVE, 4, "Too many"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> inventory.adjust(id, StockAction.ADD, 1, " "))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> inventory.adjust(UUID.randomUUID(), StockAction.ADD, 1, "Unknown"))
                .isInstanceOf(UnknownStockException.class);

        assertThat(inventory.available(id)).isEqualTo(3);
        assertThat(inventory.history(id, new PageRequest(1, 10)).total()).isEqualTo(1);
    }

    @Test
    void ordersCancellationsAndNoOpChangesAreRecordedOrIgnoredAccordingly() {
        var id = stocked(5);

        inventory.consume(lines(id, 2), "Order SK-000001");
        inventory.restock(lines(id, 2), "Order SK-000001 cancelled");
        inventory.setOnHand(id, 5, "Edited in the Product form");

        var history = inventory.history(id, new PageRequest(1, 10)).items();
        assertThat(history).extracting(StockMovement::reason)
                .containsExactly("Order SK-000001 cancelled", "Order SK-000001", "test");
        assertThat(history).extracting(StockMovement::stockAfter).containsExactly(5, 3, 5);
        assertThat(history).extracting(StockMovement::actor).containsOnly("System");
    }

    @Test
    void theThresholdIsStoredAndValidated() {
        try {
            assertThat(inventory.lowStockThreshold()).isEqualTo(5);
            inventory.setLowStockThreshold(12);
            assertThat(inventory.lowStockThreshold()).isEqualTo(12);
            assertThatThrownBy(() -> inventory.setLowStockThreshold(-1)).isInstanceOf(IllegalArgumentException.class);
            assertThatThrownBy(() -> inventory.setLowStockThreshold(Inventory.THRESHOLD_MAX + 1))
                    .isInstanceOf(IllegalArgumentException.class);
        } finally {
            inventory.setLowStockThreshold(5);
        }
    }

    @Test
    void concurrentOrdersAndAdjustmentsKeepTheHistoryConsistentWithTheStock() throws Exception {
        var id = stocked(50);
        int workers = 10;
        var barrier = new CyclicBarrier(workers);
        var executor = Executors.newFixedThreadPool(workers);
        try {
            List<Callable<Void>> tasks = new ArrayList<>();
            for (int index = 0; index < workers; index++) {
                var order = index % 2 == 0;
                tasks.add(() -> {
                    barrier.await();
                    if (order) {
                        inventory.consume(lines(id, 3), "Order");
                    } else {
                        inventory.adjust(id, StockAction.ADD, 2, "Restock");
                    }
                    return null;
                });
            }
            for (var future : executor.invokeAll(tasks)) {
                future.get();
            }
        } finally {
            executor.shutdownNow();
            executor.awaitTermination(5, TimeUnit.SECONDS);
        }

        int onHand = inventory.available(id);
        var history = inventory.history(id, new PageRequest(1, 50)).items();
        assertThat(onHand).isEqualTo(50 - 5 * 3 + 5 * 2);
        assertThat(history.stream().mapToInt(StockMovement::delta).sum()).isEqualTo(onHand);
        assertThat(history.get(0).stockAfter()).isEqualTo(onHand);
    }
}
