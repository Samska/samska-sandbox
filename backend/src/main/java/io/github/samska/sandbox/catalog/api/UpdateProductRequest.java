package io.github.samska.sandbox.catalog.api;

import java.math.BigDecimal;
import java.util.List;

/** {@code stock} is optional; when omitted the units on hand are left as they are. */
// variants: null leaves them as they are (update) or none (create); a list replaces them all.
public record UpdateProductRequest(String name, String description, BigDecimal price, String mediaKey, Integer stock,
        String category, List<VariantRequest> variants) {

    public UpdateProductRequest(String name, String description, BigDecimal price, String mediaKey, Integer stock,
            String category) {
        this(name, description, price, mediaKey, stock, category, null);
    }
}
