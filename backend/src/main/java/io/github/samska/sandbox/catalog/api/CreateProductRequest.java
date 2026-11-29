package io.github.samska.sandbox.catalog.api;

import java.math.BigDecimal;
import java.util.List;

/** {@code stock} is optional; a new Product starts with 25 units when it is omitted. */
// variants: null leaves them as they are (update) or none (create); a list replaces them all.
public record CreateProductRequest(String name, String description, BigDecimal price, String mediaKey, Integer stock,
        String category, List<VariantRequest> variants) {

    public CreateProductRequest(String name, String description, BigDecimal price, String mediaKey, Integer stock,
            String category) {
        this(name, description, price, mediaKey, stock, category, null);
    }
}
