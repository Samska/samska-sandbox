package io.github.samska.sandbox.catalog.csv;

/** The file as a whole cannot be read as a catalog (too big, empty, wrong header, broken quoting). */
public class CatalogCsvException extends RuntimeException {

    public CatalogCsvException(String message) {
        super(message);
    }
}
