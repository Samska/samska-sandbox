package io.github.samska.sandbox.paging;

/**
 * One page of a list, counted from 1. The size is capped so a list never returns an unbounded number of rows.
 */
public record PageRequest(int page, int size) {

    public static final int MAX_SIZE = 50;
    private static final int MAX_PAGE = 100_000;

    public PageRequest {
        if (page < 1 || page > MAX_PAGE) {
            throw new InvalidPageRequestException("Page must be between 1 and " + MAX_PAGE);
        }
        if (size < 1 || size > MAX_SIZE) {
            throw new InvalidPageRequestException("Size must be between 1 and " + MAX_SIZE);
        }
    }

    /** Builds a request from optional query parameters, using page 1 and {@code defaultSize} when absent. */
    public static PageRequest of(Integer page, Integer size, int defaultSize) {
        return new PageRequest(page == null ? 1 : page, size == null ? defaultSize : size);
    }

    public long offset() {
        return (long) (page - 1) * size;
    }
}
