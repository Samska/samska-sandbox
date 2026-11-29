package io.github.samska.sandbox.catalog.csv;

/** At least one row is invalid, so nothing is imported. */
public class ImportHasErrorsException extends RuntimeException {

    public ImportHasErrorsException() {
        super("The file has rows with errors");
    }
}
