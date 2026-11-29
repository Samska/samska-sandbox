package io.github.samska.sandbox.catalog.application;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;

import io.github.samska.sandbox.catalog.Product;
import io.github.samska.sandbox.catalog.ProductId;
import io.github.samska.sandbox.paging.InvalidPageRequestException;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;

@Service
public class ProductApplicationService implements ProductCatalog {

    static final int MAX_QUERY_LENGTH = 100;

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
            case REMOVED, NO_MEDIA -> throw new IllegalStateException(
                    "Unexpected media replacement result: " + change.result());
        };
    }

    public void removeMedia(ProductId id) {
        var result = productStore.removeMedia(id);

        switch (result) {
            case REMOVED, NO_MEDIA -> {
            }
            case PRODUCT_NOT_FOUND -> throw new ProductNotFoundException(id);
            case UPDATED, CAPACITY_EXCEEDED -> throw new IllegalStateException(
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
                        snapshot.product().price()));
    }
}
