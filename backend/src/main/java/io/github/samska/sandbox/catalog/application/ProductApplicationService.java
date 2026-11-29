package io.github.samska.sandbox.catalog.application;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import io.github.samska.sandbox.catalog.Product;
import io.github.samska.sandbox.catalog.InvalidProductException;
import io.github.samska.sandbox.catalog.ProductId;
import io.github.samska.sandbox.catalog.Variant;
import io.github.samska.sandbox.paging.InvalidPageRequestException;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;

@Service
public class ProductApplicationService implements ProductCatalog {

    static final int MAX_QUERY_LENGTH = 100;
    public static final int MAX_VARIANTS = 20;

    private final ProductStore productStore;
    private final ProductMediaNormalizer productMediaNormalizer;

    public ProductApplicationService(ProductStore productStore, ProductMediaNormalizer productMediaNormalizer) {
        this.productStore = productStore;
        this.productMediaNormalizer = productMediaNormalizer;
    }

    public Product createProduct(String name, String description, BigDecimal price, String mediaKey) {
        return createProduct(name, description, price, mediaKey, null);
    }

    public Product createProduct(
            String name, String description, BigDecimal price, String mediaKey, String category) {
        var product = new Product(ProductId.generate(), name, description, price, mediaKey, category);
        productStore.save(product);
        return product;
    }

    public ProductSnapshot updateProduct(
            ProductId id, String name, String description, BigDecimal price, String mediaKey) {
        return updateProduct(id, name, description, price, mediaKey, null);
    }

    public ProductSnapshot updateProduct(
            ProductId id, String name, String description, BigDecimal price, String mediaKey, String category) {
        var updatedProduct = new Product(id, name, description, price, mediaKey, category);
        requireNonNegativeVariantPrices(price, productStore.variantsOf(id));
        return productStore.replaceProduct(updatedProduct)
                .orElseThrow(() -> new ProductNotFoundException(id));
    }

    public void deleteProduct(ProductId id) {
        if (!productStore.deleteById(id)) {
            throw new ProductNotFoundException(id);
        }
    }

    public Product getProduct(ProductId id) {
        return getSnapshot(id).product();
    }

    public ProductSnapshot getSnapshot(ProductId id) {
        return productStore.findById(id)
                .orElseThrow(() -> new ProductNotFoundException(id));
    }

    public List<ProductSnapshot> listProducts() {
        return productStore.findAll().stream().toList();
    }

    public Page<ProductSnapshot> listProducts(String nameQuery, PageRequest request) {
        return listProducts(nameQuery, null, null, request);
    }

    public Page<ProductSnapshot> listProducts(
            String nameQuery, String category, String sort, PageRequest request) {
        return productStore.findPage(normalizeQuery(nameQuery), normalizeCategory(category), ProductSort.parse(sort),
                request);
    }

    private static String normalizeCategory(String category) {
        if (category == null || category.isBlank()) {
            return null;
        }
        if (!Product.CATEGORIES.contains(category)) {
            throw new InvalidPageRequestException("Category must be one of " + Product.CATEGORIES);
        }
        return category;
    }

    private static String normalizeQuery(String nameQuery) {
        if (nameQuery == null || nameQuery.isBlank()) {
            return null;
        }
        var trimmed = nameQuery.strip();
        if (trimmed.length() > MAX_QUERY_LENGTH) {
            throw new InvalidPageRequestException("Search is limited to " + MAX_QUERY_LENGTH + " characters");
        }
        return trimmed;
    }

    public ProductSnapshot uploadMedia(ProductId id, byte[] content) {
        var normalized = productMediaNormalizer.normalizeJpeg(content);
        var media = new UploadedMedia(UUID.randomUUID(), normalized);
        var change = productStore.replaceMedia(id, media);

        return switch (change.result()) {
            case UPDATED -> change.snapshot();
            case PRODUCT_NOT_FOUND -> throw new ProductNotFoundException(id);
            case CAPACITY_EXCEEDED -> throw new MediaCapacityExceededException();
            default -> throw new IllegalStateException(
                    "Unexpected media replacement result: " + change.result());
        };
    }

    public void removeMedia(ProductId id) {
        var result = productStore.removeMedia(id);

        switch (result) {
            case REMOVED, NO_MEDIA -> {
            }
            case PRODUCT_NOT_FOUND -> throw new ProductNotFoundException(id);
            default -> throw new IllegalStateException(
                    "Unexpected media removal result: " + result);
        }
    }

    /** Adds an image after the existing ones; the first image of a Product becomes its primary. */
    public ProductSnapshot addImage(ProductId id, byte[] content) {
        var normalized = productMediaNormalizer.normalizeJpeg(content);
        var change = productStore.addImage(id, new UploadedMedia(UUID.randomUUID(), normalized));

        return switch (change.result()) {
            case UPDATED -> change.snapshot();
            case PRODUCT_NOT_FOUND -> throw new ProductNotFoundException(id);
            case CAPACITY_EXCEEDED -> throw new MediaCapacityExceededException();
            case IMAGE_LIMIT_REACHED -> throw new ImageLimitReachedException();
            default -> throw new IllegalStateException("Unexpected image result: " + change.result());
        };
    }

    /** Removes one image; when it was the primary, the next one is promoted. */
    public ProductSnapshot removeImage(ProductId id, UUID mediaId) {
        var result = productStore.removeImage(id, mediaId);

        switch (result) {
            case REMOVED -> {
            }
            case PRODUCT_NOT_FOUND -> throw new ProductNotFoundException(id);
            case IMAGE_NOT_FOUND -> throw new MediaNotFoundException();
            default -> throw new IllegalStateException("Unexpected image removal result: " + result);
        }
        return getSnapshot(id);
    }

    /** Sets the display order of the images; the first one is the primary. */
    public ProductSnapshot reorderImages(ProductId id, List<UUID> order) {
        if (order == null || order.stream().anyMatch(java.util.Objects::isNull)) {
            throw new InvalidImageOrderException();
        }
        var change = productStore.reorderImages(id, order);

        return switch (change.result()) {
            case UPDATED -> change.snapshot();
            case PRODUCT_NOT_FOUND -> throw new ProductNotFoundException(id);
            case INVALID_ORDER -> throw new InvalidImageOrderException();
            default -> throw new IllegalStateException("Unexpected reorder result: " + change.result());
        };
    }

    public UploadedMedia getMedia(ProductId id, UUID mediaId) {
        getSnapshot(id);
        return productStore.findImage(id, mediaId).orElseThrow(MediaNotFoundException::new);
    }

    @Override
    public Optional<CatalogProduct> findById(UUID id) {
        return productStore.findById(new ProductId(id))
                .map(snapshot -> new CatalogProduct(
                        snapshot.product().id().value(),
                        snapshot.product().name(),
                        snapshot.product().price(),
                        productStore.variantsOf(snapshot.product().id())));
    }

    public List<Variant> variantsOf(ProductId id) {
        return productStore.variantsOf(id);
    }

    public Map<UUID, List<Variant>> variantsOf(Collection<UUID> productIds) {
        return productStore.variantsOf(productIds);
    }

    /**
     * Replaces the Product's variants. A draft with the ID of an existing variant keeps it (and so its stock);
     * one without an ID is new. Variants left out are removed.
     */
    public List<Variant> replaceVariants(ProductId id, List<VariantDraft> drafts) {
        var product = getProduct(id);
        var variants = buildVariants(id, drafts);
        requireNonNegativeVariantPrices(product.price(), variants);
        productStore.replaceVariants(id, variants);
        return variants;
    }

    /** Updates the Product and, when {@code drafts} is not null, replaces its variants, or changes nothing. */
    public ProductSnapshot updateProduct(
            ProductId id, String name, String description, BigDecimal price, String mediaKey, String category,
            List<VariantDraft> drafts) {
        if (drafts == null) {
            return updateProduct(id, name, description, price, mediaKey, category);
        }

        var variants = buildVariants(id, drafts);
        var updatedProduct = new Product(id, name, description, price, mediaKey, category);
        requireNonNegativeVariantPrices(price, variants);
        var snapshot = productStore.replaceProduct(updatedProduct)
                .orElseThrow(() -> new ProductNotFoundException(id));
        productStore.replaceVariants(id, variants);
        return snapshot;
    }

    private List<Variant> buildVariants(ProductId id, List<VariantDraft> drafts) {
        if (drafts.size() > MAX_VARIANTS) {
            throw new InvalidProductException("A Product has at most " + MAX_VARIANTS + " variants");
        }

        var existing = productStore.variantsOf(id).stream().map(Variant::id).collect(Collectors.toSet());
        var variants = new ArrayList<Variant>();
        for (var draft : drafts) {
            if (draft.id() != null && !existing.contains(draft.id())) {
                throw new InvalidProductException("Unknown variant " + draft.id());
            }

            var variant = new Variant(
                    draft.id() == null ? UUID.randomUUID() : draft.id(),
                    draft.size(), draft.colour(), draft.priceDelta());
            if (variants.stream().anyMatch(other -> other.sameOptionsAs(variant) || other.id().equals(variant.id()))) {
                throw new InvalidProductException("Each variant needs its own size and colour");
            }

            variants.add(variant);
        }

        return List.copyOf(variants);
    }

    private static void requireNonNegativeVariantPrices(BigDecimal price, List<Variant> variants) {
        if (variants.stream().anyMatch(variant -> variant.priceFor(price).signum() < 0)) {
            throw new InvalidProductException("A variant's price must not be negative");
        }
    }
}
