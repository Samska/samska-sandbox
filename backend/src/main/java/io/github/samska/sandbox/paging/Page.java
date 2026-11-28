package io.github.samska.sandbox.paging;

import java.util.List;
import java.util.function.Function;

/** A page of items and the total number of items that match the request, over all pages. */
public record Page<T>(List<T> items, int page, int size, long total) {

    public Page {
        items = List.copyOf(items);
    }

    public static <T> Page<T> of(List<T> all, PageRequest request) {
        long from = Math.min(request.offset(), all.size());
        long to = Math.min(from + request.size(), all.size());
        return new Page<>(all.subList((int) from, (int) to), request.page(), request.size(), all.size());
    }

    public <R> Page<R> map(Function<? super T, ? extends R> mapper) {
        return new Page<>(items.stream().<R>map(mapper).toList(), page, size, total);
    }
}
