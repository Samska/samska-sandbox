package io.github.samska.sandbox.catalog.application;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import io.github.samska.sandbox.catalog.Product;
import io.github.samska.sandbox.catalog.ProductId;
import io.github.samska.sandbox.catalog.Variant;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;

public interface ProductStore {

    void save(Product product);

    Optional<ProductSnapshot> replaceProduct(Product product);

    boolean deleteById(ProductId id);

    Optional<ProductSnapshot> findById(ProductId id);

    Collection<ProductSnapshot> findAll();

    /** The catalog number of each Product: a number assigned once, in order of creation, and never reused. */
    Map<UUID, Long> catalogNumbers();

    /**
     * One page of Products whose name contains {@code nameQuery} (any case) and whose category equals
     * {@code category}; null matches all. Ordered by {@code sort}.
     */
    Page<ProductSnapshot> findPage(String nameQuery, String category, ProductSort sort, PageRequest request);

    /** Replaces the primary image, or adds one when the Product has none. */
    MediaChange replaceMedia(ProductId id, UploadedMedia media);

    /** Removes the primary image; the next one, if any, becomes primary. */
    MediaChangeResult removeMedia(ProductId id);

    /** Adds an image after the others; the first image of a Product is its primary. */
    MediaChange addImage(ProductId id, UploadedMedia media);

    /** Removes one image and promotes the next when it was the primary. */
    MediaChangeResult removeImage(ProductId id, UUID mediaId);

    /** Sets the order of the images; {@code order} must list exactly the Product's images. */
    MediaChange reorderImages(ProductId id, List<UUID> order);

    /** One image of the Product, with its bytes. */
    Optional<UploadedMedia> findImage(ProductId id, UUID mediaId);

    /** The Product's variants in display order; empty for a Product without any. */
    List<Variant> variantsOf(ProductId id);

    /** The variants of each listed Product, keyed by Product ID; a Product without variants is absent. */
    Map<UUID, List<Variant>> variantsOf(Collection<UUID> productIds);

    /** Replaces all of the Product's variants, in the given order. */
    void replaceVariants(ProductId id, List<Variant> variants);
}
