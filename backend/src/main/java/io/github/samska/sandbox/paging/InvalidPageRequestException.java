package io.github.samska.sandbox.paging;

/** The page, size or filter of a list request is outside the allowed range. */
public class InvalidPageRequestException extends IllegalArgumentException {

    public InvalidPageRequestException(String message) {
        super(message);
    }
}
