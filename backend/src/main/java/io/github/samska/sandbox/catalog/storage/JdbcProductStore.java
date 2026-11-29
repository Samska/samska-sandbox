package io.github.samska.sandbox.catalog.storage;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

import io.github.samska.sandbox.audit.AuditKind;
import io.github.samska.sandbox.audit.AuditLog;
import io.github.samska.sandbox.catalog.Product;
import io.github.samska.sandbox.catalog.ProductId;
import io.github.samska.sandbox.catalog.Variant;
import io.github.samska.sandbox.catalog.application.DuplicateProductIdException;
import io.github.samska.sandbox.catalog.application.MediaChange;
import io.github.samska.sandbox.catalog.application.MediaChangeResult;
import io.github.samska.sandbox.catalog.application.MediaLimits;
import io.github.samska.sandbox.catalog.application.ProductSnapshot;
import io.github.samska.sandbox.catalog.application.ProductSort;
import io.github.samska.sandbox.catalog.application.ProductStore;
import io.github.samska.sandbox.catalog.application.UploadedMedia;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;

public class JdbcProductStore implements ProductStore {

    /** Serializes media budget decisions across transactions and processes. */
    private static final long MEDIA_BUDGET_LOCK = 0x5341_4D53_4B41_0001L;

    private static final String SNAPSHOT_COLUMNS = """
            p.product_id, p.name, p.description, p.price, p.media_key, p.category, m.media_id
            """;

    private final JdbcClient jdbc;
    private final long maxTotalMediaBytes;
    private final AuditLog audit;

    public JdbcProductStore(JdbcClient jdbc, long maxTotalMediaBytes, AuditLog audit) {
        this.jdbc = jdbc;
        this.maxTotalMediaBytes = maxTotalMediaBytes;
        this.audit = audit;
    }

    @Override
    @Transactional
    public void save(Product product) {
        int inserted = jdbc.sql("""
                        INSERT INTO products (product_id, name, description, price, media_key, category)
                        VALUES (:id, :name, :description, :price, :mediaKey, :category)
                        ON CONFLICT (product_id) DO NOTHING
                        """)
                .param("id", product.id().value())
                .param("name", product.name())
                .param("description", product.description())
                .param("price", product.price())
                .param("mediaKey", product.mediaKey())
                .param("category", product.category(), java.sql.Types.VARCHAR)
                .update();
        if (inserted == 0) {
            throw new DuplicateProductIdException();
        }
        audit.record(AuditKind.PRODUCT, "Product " + product.name(), "Created · price " + product.price());
    }

    @Override
    @Transactional
    public Optional<ProductSnapshot> replaceProduct(Product product) {
        var before = fieldsOf(product.id());
        int updated = jdbc.sql("""
                        UPDATE products
                        SET name = :name, description = :description, price = :price, media_key = :mediaKey,
                            category = :category
                        WHERE product_id = :id
                        """)
                .param("id", product.id().value())
                .param("name", product.name())
                .param("description", product.description())
                .param("price", product.price())
                .param("mediaKey", product.mediaKey())
                .param("category", product.category(), java.sql.Types.VARCHAR)
                .update();
        if (updated > 0 && before != null) {
            var summary = changes(before, product);
            if (!summary.isEmpty()) {
                audit.record(AuditKind.PRODUCT, "Product " + product.name(), summary);
            }
        }
        return updated == 0 ? Optional.empty() : findById(product.id());
    }

    private record Fields(String name, String description, java.math.BigDecimal price, String category) {
    }

    private Fields fieldsOf(ProductId id) {
        return jdbc.sql("SELECT name, description, price, category FROM products WHERE product_id = :id")
                .param("id", id.value())
                .query((rs, n) -> new Fields(rs.getString("name"), rs.getString("description"),
                        rs.getBigDecimal("price"), rs.getString("category")))
                .optional()
                .orElse(null);
    }

    /** A one-line before/after of what an edit changed; never the description text itself. */
    private static String changes(Fields before, Product after) {
        var parts = new ArrayList<String>();
        if (!before.name().equals(after.name())) {
            parts.add("name " + before.name() + " → " + after.name());
        }
        if (before.price().compareTo(after.price()) != 0) {
            parts.add("price " + before.price().toPlainString() + " → " + after.price().toPlainString());
        }
        if (!java.util.Objects.equals(before.category(), after.category())) {
            parts.add("category " + (before.category() == null ? "none" : before.category()) + " → "
                    + (after.category() == null ? "none" : after.category()));
        }
        if (!before.description().equals(after.description())) {
            parts.add("description changed");
        }
        return String.join("; ", parts);
    }

    @Override
    @Transactional
    public boolean deleteById(ProductId id) {
        var before = fieldsOf(id);
        boolean deleted = jdbc.sql("DELETE FROM products WHERE product_id = :id")
                .param("id", id.value())
                .update() > 0;
        if (deleted && before != null) {
            audit.record(AuditKind.PRODUCT, "Product " + before.name(), "Deleted");
        }
        return deleted;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<ProductSnapshot> findById(ProductId id) {
        return jdbc.sql("SELECT " + SNAPSHOT_COLUMNS + """
                        FROM products p LEFT JOIN product_media m ON m.product_id = p.product_id AND m.position = 1
                        WHERE p.product_id = :id
                        """)
                .param("id", id.value())
                .query((resultSet, rowNumber) -> row(resultSet))
                .optional()
                .map(this::withMediaBytes);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Long> catalogNumbers() {
        var numbers = new HashMap<UUID, Long>();
        jdbc.sql("SELECT product_id, position FROM products")
                .query((rs, n) -> numbers.put(rs.getObject("product_id", UUID.class), rs.getLong("position")))
                .list();
        return numbers;
    }

    @Override
    @Transactional(readOnly = true)
    public Collection<ProductSnapshot> findAll() {
        // Listing carries media IDs only; image bytes are loaded for a single Product on demand.
        var rows = jdbc.sql("SELECT " + SNAPSHOT_COLUMNS + """
                        FROM products p LEFT JOIN product_media m ON m.product_id = p.product_id AND m.position = 1
                        ORDER BY p.position
                        """)
                .query((resultSet, rowNumber) -> row(resultSet))
                .list();
        return withImageIds(rows);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ProductSnapshot> findPage(
            String nameQuery, String category, ProductSort sort, PageRequest request) {
        var pattern = nameQuery == null ? null : "%" + escapeLike(nameQuery) + "%";
        long total = jdbc.sql("""
                        SELECT COUNT(*) FROM products p
                        WHERE (CAST(:pattern AS text) IS NULL OR translate(lower(p.name), 'áàâãäåçéèêëíìîïñóòôõöúùûü', 'aaaaaaceeeeiiiinooooouuuu')
                              LIKE translate(lower(:pattern), 'áàâãäåçéèêëíìîïñóòôõöúùûü', 'aaaaaaceeeeiiiinooooouuuu') ESCAPE '\\')
                          AND (CAST(:category AS text) IS NULL OR p.category = :category)
                        """)
                .param("pattern", pattern, java.sql.Types.VARCHAR)
                .param("category", category, java.sql.Types.VARCHAR)
                .query(Long.class)
                .single();
        // Listing carries media IDs only; image bytes are loaded for a single Product on demand.
        var items = jdbc.sql("SELECT " + SNAPSHOT_COLUMNS + """
                        FROM products p LEFT JOIN product_media m ON m.product_id = p.product_id AND m.position = 1
                        WHERE (CAST(:pattern AS text) IS NULL OR translate(lower(p.name), 'áàâãäåçéèêëíìîïñóòôõöúùûü', 'aaaaaaceeeeiiiinooooouuuu')
                              LIKE translate(lower(:pattern), 'áàâãäåçéèêëíìîïñóòôõöúùûü', 'aaaaaaceeeeiiiinooooouuuu') ESCAPE '\\')
                          AND (CAST(:category AS text) IS NULL OR p.category = :category)
                        ORDER BY\s""" + orderBy(sort) + "\n" + """
                        LIMIT :limit OFFSET :offset
                        """)
                .param("pattern", pattern, java.sql.Types.VARCHAR)
                .param("category", category, java.sql.Types.VARCHAR)
                .param("limit", request.size())
                .param("offset", request.offset())
                .query((resultSet, rowNumber) -> row(resultSet))
                .list();
        return new Page<>(withImageIds(items), request.page(), request.size(), total);
    }

    /** A fixed ORDER BY fragment per sort; the user's value is never concatenated into SQL. */
    private static String orderBy(ProductSort sort) {
        return switch (sort) {
            case NAME -> "lower(p.name), p.position";
            case PRICE_ASC -> "p.price, p.position";
            case PRICE_DESC -> "p.price DESC, p.position";
            case NEWEST -> "p.position DESC";
        };
    }

    // The name search ignores case and accents ("cafe" finds "Café") by folding both sides with translate(),
    // which needs no extension: the Market is searched in Portuguese as well as English (SS-138).

    /** Makes a search term literal inside a LIKE pattern. */
    static String escapeLike(String term) {
        return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    @Override
    @Transactional
    public MediaChange replaceMedia(ProductId id, UploadedMedia media) {
        lockMediaBudget();
        if (!productExists(id)) {
            return MediaChange.productNotFound();
        }

        var primary = jdbc.sql("SELECT media_id FROM product_media WHERE product_id = :id AND position = 1")
                .param("id", id.value())
                .query(UUID.class)
                .optional();
        long otherBytes = jdbc.sql("""
                        SELECT COALESCE(SUM(byte_length), 0) FROM product_media
                        WHERE media_id IS DISTINCT FROM CAST(:primary AS uuid)
                        """)
                .param("primary", primary.orElse(null), java.sql.Types.OTHER)
                .query(Long.class)
                .single();
        if (otherBytes + media.byteLength() > maxTotalMediaBytes) {
            return MediaChange.capacityExceeded();
        }

        if (primary.isPresent()) {
            jdbc.sql("DELETE FROM product_media WHERE media_id = :mediaId")
                    .param("mediaId", primary.get())
                    .update();
        }
        insertImage(id, media, 1);
        auditProduct(id, "Image replaced");
        return MediaChange.updated(snapshotOf(id));
    }

    @Override
    @Transactional
    public MediaChangeResult removeMedia(ProductId id) {
        if (!productExists(id)) {
            return MediaChangeResult.PRODUCT_NOT_FOUND;
        }

        var primary = jdbc.sql("SELECT media_id FROM product_media WHERE product_id = :id AND position = 1")
                .param("id", id.value())
                .query(UUID.class)
                .optional();
        if (primary.isEmpty()) {
            return MediaChangeResult.NO_MEDIA;
        }
        deleteImage(id, primary.get());
        auditProduct(id, "Image removed");
        return MediaChangeResult.REMOVED;
    }

    @Override
    @Transactional
    public MediaChange addImage(ProductId id, UploadedMedia media) {
        lockMediaBudget();
        if (!productExists(id)) {
            return MediaChange.productNotFound();
        }

        int count = jdbc.sql("SELECT COUNT(*) FROM product_media WHERE product_id = :id")
                .param("id", id.value())
                .query(Integer.class)
                .single();
        if (count >= MediaLimits.MAX_IMAGES_PER_PRODUCT) {
            return MediaChange.imageLimitReached();
        }
        long total = jdbc.sql("SELECT COALESCE(SUM(byte_length), 0) FROM product_media")
                .query(Long.class)
                .single();
        if (total + media.byteLength() > maxTotalMediaBytes) {
            return MediaChange.capacityExceeded();
        }

        insertImage(id, media, count + 1);
        auditProduct(id, "Image added");
        return MediaChange.updated(snapshotOf(id));
    }

    @Override
    @Transactional
    public MediaChangeResult removeImage(ProductId id, UUID mediaId) {
        if (!productExists(id)) {
            return MediaChangeResult.PRODUCT_NOT_FOUND;
        }

        var exists = jdbc.sql("SELECT 1 FROM product_media WHERE product_id = :id AND media_id = :mediaId")
                .param("id", id.value())
                .param("mediaId", mediaId)
                .query(Integer.class)
                .optional()
                .isPresent();
        if (!exists) {
            return MediaChangeResult.IMAGE_NOT_FOUND;
        }
        deleteImage(id, mediaId);
        auditProduct(id, "Image removed");
        return MediaChangeResult.REMOVED;
    }

    @Override
    @Transactional
    public MediaChange reorderImages(ProductId id, List<UUID> order) {
        if (!productExists(id)) {
            return MediaChange.productNotFound();
        }

        var current = imageIdsOf(id);
        if (order.size() != current.size() || !new HashSet<>(order).equals(new HashSet<>(current))) {
            return MediaChange.invalidOrder();
        }
        // The unique position constraint is deferred, so the positions can be rewritten in any order.
        for (int index = 0; index < order.size(); index++) {
            jdbc.sql("UPDATE product_media SET position = :position WHERE media_id = :mediaId")
                    .param("position", index + 1)
                    .param("mediaId", order.get(index))
                    .update();
        }
        if (!order.equals(current)) {
            auditProduct(id, "Images reordered");
        }
        return MediaChange.updated(snapshotOf(id));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<UploadedMedia> findImage(ProductId id, UUID mediaId) {
        return jdbc.sql("SELECT media_id, jpeg FROM product_media WHERE product_id = :id AND media_id = :mediaId")
                .param("id", id.value())
                .param("mediaId", mediaId)
                .query((resultSet, rowNumber) -> new UploadedMedia(
                        resultSet.getObject("media_id", UUID.class), resultSet.getBytes("jpeg")))
                .optional();
    }

    private void insertImage(ProductId id, UploadedMedia media, int position) {
        jdbc.sql("""
                        INSERT INTO product_media (product_id, media_id, jpeg, byte_length, position)
                        VALUES (:id, :mediaId, :jpeg, :byteLength, :position)
                        """)
                .param("id", id.value())
                .param("mediaId", media.id())
                .param("jpeg", media.jpegBytes())
                .param("byteLength", media.byteLength())
                .param("position", position)
                .update();
    }

    /** Deletes one image and closes the gap, so the next image becomes primary when the first goes. */
    private void deleteImage(ProductId id, UUID mediaId) {
        jdbc.sql("DELETE FROM product_media WHERE media_id = :mediaId")
                .param("mediaId", mediaId)
                .update();
        var remaining = imageIdsOf(id);
        for (int index = 0; index < remaining.size(); index++) {
            jdbc.sql("UPDATE product_media SET position = :position WHERE media_id = :mediaId")
                    .param("position", index + 1)
                    .param("mediaId", remaining.get(index))
                    .update();
        }
    }

    private List<UUID> imageIdsOf(ProductId id) {
        return jdbc.sql("SELECT media_id FROM product_media WHERE product_id = :id ORDER BY position")
                .param("id", id.value())
                .query(UUID.class)
                .list();
    }

    /** The Product with its primary image bytes and all image IDs, as the API returns it after a change. */
    private ProductSnapshot snapshotOf(ProductId id) {
        var row = jdbc.sql("SELECT " + SNAPSHOT_COLUMNS + """
                        FROM products p LEFT JOIN product_media m ON m.product_id = p.product_id AND m.position = 1
                        WHERE p.product_id = :id
                        """)
                .param("id", id.value())
                .query((resultSet, rowNumber) -> row(resultSet))
                .single();
        return withMediaBytes(row);
    }

    /** Adds every Product's ordered image IDs to a listing, in one query. */
    private List<ProductSnapshot> withImageIds(List<Row> rows) {
        var ids = rows.stream().map(row -> row.product().id().value()).toList();
        var images = new HashMap<UUID, List<UUID>>();
        if (!ids.isEmpty()) {
            jdbc.sql("SELECT product_id, media_id FROM product_media WHERE product_id IN (:ids) ORDER BY position")
                    .param("ids", ids)
                    .query((resultSet, rowNumber) -> {
                        images.computeIfAbsent(resultSet.getObject("product_id", UUID.class), key -> new ArrayList<>())
                                .add(resultSet.getObject("media_id", UUID.class));
                        return null;
                    })
                    .list();
        }
        return rows.stream()
                .map(row -> new ProductSnapshot(
                        row.product(), row.mediaId(), null, images.getOrDefault(row.product().id().value(), List.of())))
                .toList();
    }

    private void lockMediaBudget() {
        jdbc.sql("SELECT pg_advisory_xact_lock(:key)")
                .param("key", MEDIA_BUDGET_LOCK)
                .query()
                .listOfRows();
    }

    private boolean productExists(ProductId id) {
        return jdbc.sql("SELECT 1 FROM products WHERE product_id = :id FOR UPDATE")
                .param("id", id.value())
                .query(Integer.class)
                .optional()
                .isPresent();
    }

    private ProductSnapshot withMediaBytes(Row row) {
        if (row.mediaId() == null) {
            return new ProductSnapshot(row.product(), null, null);
        }

        var media = jdbc.sql("SELECT media_id, jpeg FROM product_media WHERE media_id = :mediaId")
                .param("mediaId", row.mediaId())
                .query((resultSet, rowNumber) -> new UploadedMedia(
                        resultSet.getObject("media_id", UUID.class), resultSet.getBytes("jpeg")))
                .single();
        return new ProductSnapshot(row.product(), media.id(), media, imageIdsOf(row.product().id()));
    }

    private static Row row(java.sql.ResultSet resultSet) throws java.sql.SQLException {
        var product = new Product(
                new ProductId(resultSet.getObject("product_id", UUID.class)),
                resultSet.getString("name"),
                resultSet.getString("description"),
                resultSet.getBigDecimal("price"),
                resultSet.getString("media_key"),
                resultSet.getString("category"));
        return new Row(product, resultSet.getObject("media_id", UUID.class));
    }

    private record Row(Product product, UUID mediaId) {
    }

    @Override
    @Transactional(readOnly = true)
    public List<Variant> variantsOf(ProductId id) {
        return variantsOf(List.of(id.value())).getOrDefault(id.value(), List.of());
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, List<Variant>> variantsOf(Collection<UUID> productIds) {
        var result = new HashMap<UUID, List<Variant>>();
        if (productIds.isEmpty()) {
            return result;
        }

        jdbc.sql("""
                        SELECT product_id, variant_id, size, colour, price_delta
                        FROM product_variants WHERE product_id IN (:ids) ORDER BY position
                        """)
                .param("ids", productIds)
                .query((resultSet, rowNumber) -> {
                    result.computeIfAbsent(resultSet.getObject("product_id", UUID.class), key -> new ArrayList<>())
                            .add(new Variant(
                                    resultSet.getObject("variant_id", UUID.class),
                                    resultSet.getString("size"),
                                    resultSet.getString("colour"),
                                    resultSet.getBigDecimal("price_delta")));
                    return null;
                })
                .list();
        return result;
    }

    @Override
    @Transactional
    public void replaceVariants(ProductId id, List<Variant> variants) {
        var before = variantSummary(id);
        jdbc.sql("DELETE FROM product_variants WHERE product_id = :id").param("id", id.value()).update();
        int position = 1;
        for (var variant : variants) {
            jdbc.sql("""
                            INSERT INTO product_variants (variant_id, product_id, size, colour, price_delta, position)
                            VALUES (:variantId, :id, :size, :colour, :delta, :position)
                            """)
                    .param("variantId", variant.id())
                    .param("id", id.value())
                    .param("size", variant.size())
                    .param("colour", variant.colour())
                    .param("delta", variant.priceDelta())
                    .param("position", position++)
                    .update();
        }
        var after = variantSummary(id);
        if (!after.equals(before)) {
            auditProduct(id, "Variants " + before.size() + " → " + after.size() + (after.size() == before.size()
                    ? " (options or prices changed)" : ""));
        }
    }

    /** Size, colour and price difference of each variant in order, to tell whether a save changed any. */
    private List<String> variantSummary(ProductId id) {
        return jdbc.sql("SELECT size, colour, price_delta FROM product_variants WHERE product_id = :id ORDER BY position")
                .param("id", id.value())
                .query((rs, n) -> rs.getString("size") + "/" + rs.getString("colour") + "/"
                        + rs.getBigDecimal("price_delta").toPlainString())
                .list();
    }

    private void auditProduct(ProductId id, String summary) {
        var fields = fieldsOf(id);
        if (fields != null) {
            audit.record(AuditKind.PRODUCT, "Product " + fields.name(), summary);
        }
    }
}
