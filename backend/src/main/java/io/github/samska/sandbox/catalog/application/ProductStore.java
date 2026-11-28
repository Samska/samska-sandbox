package io.github.samska.sandbox.catalog.application;

import java.util.Optional;
import java.util.Collection;

import io.github.samska.sandbox.catalog.Product;
import io.github.samska.sandbox.catalog.ProductId;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;

public interface ProductStore {

    void save(Product product);

    Optional<ProductSnapshot> replaceProduct(Product product);

    boolean deleteById(ProductId id);

    Optional<ProductSnapshot> findById(ProductId id);

    Collection<ProductSnapshot> findAll();

    /**
     * One page of Products whose name contains {@code nameQuery} (any case) and whose category equals
     * {@code category}; null matches all. Ordered by {@code sort}.
     */
    Page<ProductSnapshot> findPage(String nameQuery, String category, ProductSort sort, PageRequest request);

    MediaChange replaceMedia(ProductId id, UploadedMedia media);

    MediaChangeResult removeMedia(ProductId id);
}
