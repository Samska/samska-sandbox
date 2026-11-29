package io.github.samska.sandbox.catalog.storage;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;

import io.github.samska.sandbox.catalog.JpegTestImages;
import io.github.samska.sandbox.catalog.Product;
import io.github.samska.sandbox.catalog.ProductId;
import io.github.samska.sandbox.catalog.Variant;
import io.github.samska.sandbox.catalog.application.DuplicateProductIdException;
import io.github.samska.sandbox.catalog.application.MediaChange;
import io.github.samska.sandbox.catalog.application.MediaChangeResult;
import io.github.samska.sandbox.catalog.application.ProductSnapshot;
import io.github.samska.sandbox.catalog.application.ProductSort;
import io.github.samska.sandbox.catalog.application.ProductStore;
import io.github.samska.sandbox.catalog.application.UploadedMedia;
import io.github.samska.sandbox.support.OrderDatabaseTestSupport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@TestPropertySource(properties = "catalog.media.max-total-bytes=1000")
class JdbcProductStoreTest extends OrderDatabaseTestSupport {

    @Autowired
    private ProductStore store;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void usesTheProductionJdbcStore() {
        assertThat(store).isInstanceOf(JdbcProductStore.class);
    }

    @Test
    void roundTripsAProductWithExactPriceAndCuratedMediaKeyAndRejectsADuplicate() {
        var product = product("Canvas Tote", "12.50", "canvas-market-tote");

        store.save(product);

        var loaded = store.findById(product.id()).orElseThrow().product();
        assertThat(loaded.name()).isEqualTo("Canvas Tote");
        assertThat(loaded.description()).isEqualTo("Synthetic description");
        assertThat(loaded.price()).isEqualByComparingTo("12.50");
        assertThat(loaded.mediaKey()).isEqualTo("canvas-market-tote");
        assertThatThrownBy(() -> store.save(product)).isInstanceOf(DuplicateProductIdException.class);
        assertThat(store.findAll()).hasSize(1);
    }

    @Test
    void listsProductsInInsertionOrderEvenAfterAReplace() {
        var first = product("First", "1.00", null);
        var second = product("Second", "2.00", null);
        var third = product("Third", "3.00", null);
        store.save(first);
        store.save(second);
        store.save(third);

        store.replaceProduct(new Product(first.id(), "First renamed", "Changed", new BigDecimal("9.00"), null));

        assertThat(store.findAll()).extracting(snapshot -> snapshot.product().name())
                .containsExactly("First renamed", "Second", "Third");
    }

    @Test
    void storesACategoryAndPagesByCategoryAndSort() {
        var pan = new Product(ProductId.generate(), "pan", "Synthetic", new BigDecimal("30.00"), null, "Kitchen");
        var ladle = new Product(ProductId.generate(), "Ladle", "Synthetic", new BigDecimal("5.00"), null, "Kitchen");
        var saw = new Product(ProductId.generate(), "Saw", "Synthetic", new BigDecimal("20.00"), null, "Workshop");
        var loose = product("Loose", "1.00", null);
        for (var product : java.util.List.of(pan, ladle, saw, loose)) {
            store.save(product);
        }
        var firstPage = new io.github.samska.sandbox.paging.PageRequest(1, 10);

        assertThat(store.findById(saw.id()).orElseThrow().product().category()).isEqualTo("Workshop");
        assertThat(store.findById(loose.id()).orElseThrow().product().category()).isNull();
        assertThat(names(store.findPage(null, "Kitchen", ProductSort.NAME, firstPage).items()))
                .as("name order ignores case").containsExactly("Ladle", "pan");
        assertThat(store.findPage(null, "Kitchen", ProductSort.NAME, firstPage).total()).isEqualTo(2);
        assertThat(names(store.findPage(null, "Kitchen", ProductSort.PRICE_DESC, firstPage).items()))
                .containsExactly("pan", "Ladle");
        assertThat(names(store.findPage("a", null, ProductSort.PRICE_ASC, firstPage).items()))
                .containsExactly("Ladle", "Saw", "pan");
        assertThat(names(store.findPage(null, null, ProductSort.NEWEST, firstPage).items()))
                .containsExactly("Loose", "Saw", "Ladle", "pan");
        assertThat(store.findPage(null, "Bags", ProductSort.NAME, firstPage).total()).isZero();
    }

    @Test
    void nameSearchIgnoresCaseAndAccents() {
        var accented = new Product(ProductId.generate(), "Caneca de Café Açaí", "Synthetic", new BigDecimal("8.00"), null, "Kitchen");
        var plain = new Product(ProductId.generate(), "Caneca simples", "Synthetic", new BigDecimal("7.00"), null, "Kitchen");
        store.save(accented);
        store.save(plain);
        var firstPage = new io.github.samska.sandbox.paging.PageRequest(1, 10);

        assertThat(names(store.findPage("cafe acai", null, ProductSort.NAME, firstPage).items()))
                .containsExactly("Caneca de Café Açaí");
        assertThat(names(store.findPage("CAFÉ", null, ProductSort.NAME, firstPage).items()))
                .containsExactly("Caneca de Café Açaí");
        assertThat(store.findPage("caneca", null, ProductSort.NAME, firstPage).total()).isEqualTo(2);
    }

    private static java.util.List<String> names(java.util.List<ProductSnapshot> snapshots) {
        return snapshots.stream().map(snapshot -> snapshot.product().name()).toList();
    }

    @Test
    void replaceKeepsTheUploadedImageAndAnUnknownProductIsEmpty() {
        var product = product("Canvas Tote", "12.50", null);
        store.save(product);
        var media = media(1);
        store.replaceMedia(product.id(), media);

        var replaced = store.replaceProduct(new Product(product.id(), "Renamed", "Changed", new BigDecimal("3.00"), null))
                .orElseThrow();

        assertThat(replaced.product().name()).isEqualTo("Renamed");
        assertThat(replaced.uploadedMediaId()).isEqualTo(media.id());
        assertThat(store.replaceProduct(product("Unknown", "1.00", null))).isEmpty();
    }

    @Test
    void storesOneImagePerProductReplacesItAndServesTheBytesOnlyForASingleProduct() {
        var product = product("Canvas Tote", "12.50", null);
        store.save(product);
        var first = media(1);
        var second = media(2);

        assertThat(store.replaceMedia(product.id(), first).result()).isEqualTo(MediaChangeResult.UPDATED);
        var replaced = store.replaceMedia(product.id(), second);

        assertThat(replaced.snapshot().uploadedMediaId()).isEqualTo(second.id());
        assertThat(store.findById(product.id()).orElseThrow().media().jpegBytes()).isEqualTo(second.jpegBytes());
        var listed = store.findAll().iterator().next();
        assertThat(listed.uploadedMediaId()).isEqualTo(second.id());
        assertThat(listed.media()).isNull();
        assertThat(count("product_media")).isEqualTo(1);
    }

    @Test
    void removesMediaAndReportsTheOutcomes() {
        var product = product("Canvas Tote", "12.50", null);
        store.save(product);
        store.replaceMedia(product.id(), media(1));

        assertThat(store.removeMedia(product.id())).isEqualTo(MediaChangeResult.REMOVED);
        assertThat(store.removeMedia(product.id())).isEqualTo(MediaChangeResult.NO_MEDIA);
        assertThat(store.removeMedia(ProductId.generate())).isEqualTo(MediaChangeResult.PRODUCT_NOT_FOUND);
        assertThat(store.findById(product.id()).orElseThrow().uploadedMediaId()).isNull();
    }

    @Test
    void deletingAProductAlsoDeletesItsMediaAndFreesTheBudget() {
        var product = product("Canvas Tote", "12.50", null);
        store.save(product);
        store.replaceMedia(product.id(), media(1));

        assertThat(store.deleteById(product.id())).isTrue();
        assertThat(store.deleteById(product.id())).isFalse();

        assertThat(count("product_media")).isZero();
        assertThat(store.findById(product.id())).isEmpty();
    }

    @Test
    void enforcesTheAggregateMediaBudgetAndAReplacementReusesItsOwnShare() {
        var first = product("First", "1.00", null);
        var second = product("Second", "2.00", null);
        store.save(first);
        store.save(second);
        int size = media(1).byteLength();
        assertThat(size).isLessThan(1000).isGreaterThan(500);

        assertThat(store.replaceMedia(first.id(), media(1)).result()).isEqualTo(MediaChangeResult.UPDATED);
        assertThat(store.replaceMedia(second.id(), media(2)).result()).isEqualTo(MediaChangeResult.CAPACITY_EXCEEDED);
        assertThat(store.replaceMedia(first.id(), media(3)).result()).isEqualTo(MediaChangeResult.UPDATED);
        assertThat(store.replaceMedia(ProductId.generate(), media(4)).result())
                .isEqualTo(MediaChangeResult.PRODUCT_NOT_FOUND);
        assertThat(count("product_media")).isEqualTo(1);
    }

    @Test
    void concurrentUploadsNeverExceedTheMediaBudget() throws Exception {
        var products = new ArrayList<Product>();
        for (int i = 0; i < 4; i++) {
            var product = product("Product " + i, "1.00", null);
            store.save(product);
            products.add(product);
        }
        var barrier = new CyclicBarrier(products.size());
        var executor = Executors.newFixedThreadPool(products.size());
        try {
            List<Callable<MediaChange>> tasks = new ArrayList<>();
            for (int i = 0; i < products.size(); i++) {
                var product = products.get(i);
                var media = media(i + 1);
                tasks.add(() -> {
                    barrier.await(10, TimeUnit.SECONDS);
                    return store.replaceMedia(product.id(), media);
                });
            }

            var results = new ArrayList<MediaChangeResult>();
            for (var future : executor.invokeAll(tasks, 30, TimeUnit.SECONDS)) {
                results.add(future.get().result());
            }

            assertThat(results).containsOnly(MediaChangeResult.UPDATED, MediaChangeResult.CAPACITY_EXCEEDED);
            assertThat(results.stream().filter(MediaChangeResult.UPDATED::equals)).hasSize(1);
            assertThat(jdbcTemplate.queryForObject(
                    "SELECT COALESCE(SUM(byte_length), 0) FROM product_media", Long.class)).isLessThanOrEqualTo(1000);
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void keepsSeveralImagesInOrderAndListsTheirIdsWithoutBytes() {
        var product = product("Gallery", "10.00", null);
        store.save(product);
        var first = tiny(1);
        var second = tiny(2);
        var third = tiny(3);
        store.addImage(product.id(), first);
        store.addImage(product.id(), second);
        store.addImage(product.id(), third);

        var detail = store.findById(product.id()).orElseThrow();
        assertThat(detail.uploadedMediaId()).isEqualTo(first.id());
        assertThat(detail.media().jpegBytes()).isEqualTo(first.jpegBytes());
        assertThat(detail.imageIds()).containsExactly(first.id(), second.id(), third.id());
        var listed = store.findPage(null, null, ProductSort.NAME, new io.github.samska.sandbox.paging.PageRequest(1, 10))
                .items().get(0);
        assertThat(listed.media()).isNull();
        assertThat(listed.imageIds()).containsExactly(first.id(), second.id(), third.id());
        assertThat(store.findImage(product.id(), second.id()).orElseThrow().jpegBytes())
                .isEqualTo(second.jpegBytes());
        assertThat(store.findImage(product.id(), UUID.randomUUID())).isEmpty();
    }

    @Test
    void refusesTheSeventhImage() {
        var product = product("Gallery", "10.00", null);
        store.save(product);
        for (int index = 1; index <= io.github.samska.sandbox.catalog.application.MediaLimits.MAX_IMAGES_PER_PRODUCT;
                index++) {
            jdbcTemplate.update(
                    "INSERT INTO product_media (product_id, media_id, jpeg, byte_length, position) VALUES (?, ?, ?, 1, ?)",
                    product.id().value(), UUID.randomUUID(), new byte[] {1}, index);
        }

        assertThat(store.addImage(product.id(), media(1)).result()).isEqualTo(MediaChangeResult.IMAGE_LIMIT_REACHED);
    }

    @Test
    void reordersRemovesAndPromotesAtomically() {
        var product = product("Gallery", "10.00", null);
        store.save(product);
        var first = tiny(1);
        var second = tiny(2);
        var third = tiny(3);
        store.addImage(product.id(), first);
        store.addImage(product.id(), second);
        store.addImage(product.id(), third);

        var reordered = store.reorderImages(product.id(), List.of(third.id(), first.id(), second.id()));
        assertThat(reordered.snapshot().imageIds()).containsExactly(third.id(), first.id(), second.id());
        assertThat(reordered.snapshot().uploadedMediaId()).isEqualTo(third.id());
        assertThat(store.reorderImages(product.id(), List.of(third.id(), first.id())).result())
                .isEqualTo(MediaChangeResult.INVALID_ORDER);
        assertThat(store.reorderImages(ProductId.generate(), List.of()).result())
                .isEqualTo(MediaChangeResult.PRODUCT_NOT_FOUND);

        assertThat(store.removeImage(product.id(), third.id())).isEqualTo(MediaChangeResult.REMOVED);
        var after = store.findById(product.id()).orElseThrow();
        assertThat(after.imageIds()).containsExactly(first.id(), second.id());
        assertThat(after.uploadedMediaId()).isEqualTo(first.id());
        assertThat(jdbcTemplate.queryForList(
                        "SELECT position FROM product_media WHERE product_id = ? ORDER BY position",
                        Integer.class, product.id().value()))
                .containsExactly(1, 2);
        assertThat(store.removeImage(product.id(), third.id())).isEqualTo(MediaChangeResult.IMAGE_NOT_FOUND);
    }

    @Test
    void replacingMediaChangesOnlyThePrimaryImage() {
        var product = product("Gallery", "10.00", null);
        store.save(product);
        var first = tiny(1);
        var second = tiny(2);
        var replacement = tiny(3);
        store.addImage(product.id(), first);
        store.addImage(product.id(), second);

        store.replaceMedia(product.id(), replacement);

        assertThat(store.findById(product.id()).orElseThrow().imageIds())
                .containsExactly(replacement.id(), second.id());
    }

    private static Product product(String name, String price, String mediaKey) {
        return new Product(ProductId.generate(), name, "Synthetic description", new BigDecimal(price), mediaKey);
    }

    @Test
    void storesOrderedVariantsKeepsTheirIdsAndRefusesTheSameOptionsTwice() {
        var product = product("Tee", "20.00", null);
        store.save(product);
        var signal = new Variant(UUID.randomUUID(), "M", "Signal", new BigDecimal("0"));
        var navy = new Variant(UUID.randomUUID(), "L", "Navy", new BigDecimal("2.00"));

        store.replaceVariants(product.id(), List.of(signal, navy));

        assertThat(store.variantsOf(product.id())).containsExactly(signal, navy);
        assertThat(store.variantsOf(List.of(product.id().value(), UUID.randomUUID())))
                .containsOnlyKeys(product.id().value())
                .containsEntry(product.id().value(), List.of(signal, navy));

        store.replaceVariants(product.id(), List.of(navy));
        assertThat(store.variantsOf(product.id())).containsExactly(navy);

        var sameOptions = new Variant(UUID.randomUUID(), "l", "NAVY", BigDecimal.ZERO);
        assertThatThrownBy(() -> store.replaceVariants(product.id(), List.of(navy, sameOptions)))
                .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
        assertThat(store.variantsOf(product.id())).containsExactly(navy);

        store.replaceVariants(product.id(), List.of());
        assertThat(store.variantsOf(product.id())).isEmpty();
    }

    @Test
    void deletingAProductDeletesItsVariants() {
        var product = product("Tee", "20.00", null);
        store.save(product);
        store.replaceVariants(product.id(), List.of(new Variant(UUID.randomUUID(), "M", "Signal", BigDecimal.ZERO)));
        assertThat(count("product_variants")).isEqualTo(1);

        assertThat(store.deleteById(product.id())).isTrue();

        assertThat(count("product_variants")).isZero();
    }

    /** A few bytes, so several images fit in this test's small media budget. */
    private static UploadedMedia tiny(int seed) {
        return new UploadedMedia(UUID.randomUUID(), new byte[] {(byte) seed, 1, 2});
    }

    private static UploadedMedia media(int seed) {
        return new UploadedMedia(UUID.randomUUID(), JpegTestImages.jpeg(30 + seed, 30));
    }

    private long count(String table) {
        return jdbcTemplate.queryForObject("SELECT count(*) FROM " + table, Long.class);
    }
}
