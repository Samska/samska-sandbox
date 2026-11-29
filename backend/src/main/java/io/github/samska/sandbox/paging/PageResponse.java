package io.github.samska.sandbox.paging;

import java.util.List;

/** The JSON shape of every paged list: {@code items}, the 1-based {@code page}, {@code size} and {@code total}. */
public record PageResponse<T>(List<T> items, int page, int size, long total) {

    public static <T> PageResponse<T> from(Page<T> page) {
        return new PageResponse<>(page.items(), page.page(), page.size(), page.total());
    }
}
