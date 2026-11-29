package io.github.samska.sandbox.catalog.api;

import java.util.List;
import java.util.UUID;

/** The Product's images in the order they should be shown; the first is the primary. */
public record ImageOrderRequest(List<UUID> imageIds) {
}
