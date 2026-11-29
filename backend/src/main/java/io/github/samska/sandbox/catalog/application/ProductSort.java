package io.github.samska.sandbox.catalog.application;

import io.github.samska.sandbox.paging.InvalidPageRequestException;

/** How a page of Products is ordered. Ties are broken by catalog position so paging is stable. */
public enum ProductSort {
    NAME("name"),
    PRICE_ASC("price_asc"),
    PRICE_DESC("price_desc"),
    NEWEST("newest");

    private final String parameter;

    ProductSort(String parameter) {
        this.parameter = parameter;
    }

    /** Reads the {@code sort} query parameter; absent means name order. */
    public static ProductSort parse(String value) {
        if (value == null || value.isBlank()) {
            return NAME;
        }
        for (var sort : values()) {
            if (sort.parameter.equals(value)) {
                return sort;
            }
        }
        throw new InvalidPageRequestException("Sort must be one of name, price_asc, price_desc, newest");
    }
}
