package io.github.samska.sandbox.catalog.storage;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.locks.ReentrantLock;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import io.github.samska.sandbox.catalog.Product;
import io.github.samska.sandbox.catalog.ProductId;
import io.github.samska.sandbox.catalog.Variant;
import io.github.samska.sandbox.catalog.application.DuplicateProductIdException;
import io.github.samska.sandbox.catalog.application.MediaChange;
import io.github.samska.sandbox.catalog.application.MediaChangeResult;
import io.github.samska.sandbox.catalog.application.MediaLimits;
import io.github.samska.sandbox.catalog.application.ProductSnapshot;
import io.github.samska.sandbox.catalog.application.ProductSort;
import io.github.samska.sandbox.catalog.application.ProductStore;
import io.github.samska.sandbox.catalog.application.UploadedMedia;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;

/** Process-local store used by the {@code no-database} test profile and pure unit tests. */
@Component
@Profile("no-database")
public class InMemoryProductStore implements ProductStore {

    private final long maxTotalMediaBytes;
    private final ReentrantLock lock = new ReentrantLock();
    private final Map<ProductId, StoredProduct> products = new LinkedHashMap<>();
    private final Map<ProductId, List<Variant>> variants = new java.util.HashMap<>();
    private final Map<ProductId, Long> numbers = new java.util.HashMap<>();
    private long nextNumber = 1;
    private long totalMediaBytes;

    public InMemoryProductStore(
            @Value("${catalog.media.max-total-bytes:" + MediaLimits.MAX_TOTAL_STORED_BYTES + "}") long maxTotalMediaBytes) {
        this.maxTotalMediaBytes = maxTotalMediaBytes;
    }

    @Override
    public void save(Product product) {
        lock.lock();
        try {
            if (products.putIfAbsent(product.id(), new StoredProduct(product, List.of())) != null) {
                throw new DuplicateProductIdException();
            }
            numbers.put(product.id(), nextNumber++);
        } finally {
            lock.unlock();
        }
    }

    @Override
    public Optional<ProductSnapshot> replaceProduct(Product product) {
        lock.lock();
        try {
            var existing = products.get(product.id());
            if (existing == null) {
                return Optional.empty();
            }

            var replacement = new StoredProduct(product, existing.images());
            products.put(product.id(), replacement);
            return Optional.of(replacement.toSnapshot());
        } finally {
            lock.unlock();
        }
    }

    @Override
    public boolean deleteById(ProductId id) {
        lock.lock();
        try {
            var removed = products.remove(id);
            if (removed == null) {
                return false;
            }

            variants.remove(id);
            totalMediaBytes -= removed.mediaByteLength();
            return true;
        } finally {
            lock.unlock();
        }
    }

    @Override
    public Optional<ProductSnapshot> findById(ProductId id) {
        lock.lock();
        try {
            var stored = products.get(id);
            return stored == null ? Optional.empty() : Optional.of(stored.toSnapshot());
        } finally {
            lock.unlock();
        }
    }

    @Override
    public Map<UUID, Long> catalogNumbers() {
        lock.lock();
        try {
            var result = new java.util.HashMap<UUID, Long>();
            numbers.forEach((id, number) -> result.put(id.value(), number));
            return result;
        } finally {
            lock.unlock();
        }
    }

    @Override
    public Collection<ProductSnapshot> findAll() {
        lock.lock();
        try {
            return products.values().stream().map(StoredProduct::toSnapshot).toList();
        } finally {
            lock.unlock();
        }
    }

    @Override
    public Page<ProductSnapshot> findPage(
            String nameQuery, String category, ProductSort sort, PageRequest request) {
        lock.lock();
        try {
            var needle = nameQuery == null ? null : fold(nameQuery);
            var matching = products.values().stream()
                    .filter(stored -> needle == null
                            || fold(stored.toSnapshot().product().name()).contains(needle))
                    .filter(stored -> category == null || category.equals(stored.product().category()))
                    .map(StoredProduct::toSnapshot)
                    .toList();
            matching = sorted(matching, sort);
            return Page.of(matching, request);
        } finally {
            lock.unlock();
        }
    }

    private static List<ProductSnapshot> sorted(List<ProductSnapshot> catalogOrder, ProductSort sort) {
        Comparator<ProductSnapshot> byName = Comparator.comparing(
                (ProductSnapshot snapshot) -> snapshot.product().name().toLowerCase(Locale.ROOT));
        Comparator<ProductSnapshot> byPrice = Comparator.comparing(snapshot -> snapshot.product().price());
        var ordered = new ArrayList<>(catalogOrder);
        // The sort is stable, so equal keys keep catalog position order.
        switch (sort) {
            case NAME -> ordered.sort(byName);
            case PRICE_ASC -> ordered.sort(byPrice);
            case PRICE_DESC -> ordered.sort(byPrice.reversed());
            case NEWEST -> java.util.Collections.reverse(ordered);
        }
        return ordered;
    }

    @Override
    public MediaChange replaceMedia(ProductId id, UploadedMedia media) {
        lock.lock();
        try {
            var existing = products.get(id);
            if (existing == null) {
                return MediaChange.productNotFound();
            }

            var images = new ArrayList<>(existing.images());
            long newTotalBytes = totalMediaBytes + media.byteLength();
            if (!images.isEmpty()) {
                newTotalBytes -= images.get(0).byteLength();
                images.set(0, media);
            } else {
                images.add(media);
            }
            if (newTotalBytes > maxTotalMediaBytes) {
                return MediaChange.capacityExceeded();
            }

            var replacement = new StoredProduct(existing.product(), images);
            products.put(id, replacement);
            totalMediaBytes = newTotalBytes;
            return MediaChange.updated(replacement.toSnapshot());
        } finally {
            lock.unlock();
        }
    }

    @Override
    public MediaChangeResult removeMedia(ProductId id) {
        lock.lock();
        try {
            var existing = products.get(id);
            if (existing == null) {
                return MediaChangeResult.PRODUCT_NOT_FOUND;
            }
            if (existing.images().isEmpty()) {
                return MediaChangeResult.NO_MEDIA;
            }

            return removeImageAt(id, existing, 0);
        } finally {
            lock.unlock();
        }
    }

    @Override
    public MediaChange addImage(ProductId id, UploadedMedia media) {
        lock.lock();
        try {
            var existing = products.get(id);
            if (existing == null) {
                return MediaChange.productNotFound();
            }
            if (existing.images().size() >= MediaLimits.MAX_IMAGES_PER_PRODUCT) {
                return MediaChange.imageLimitReached();
            }
            if (totalMediaBytes + media.byteLength() > maxTotalMediaBytes) {
                return MediaChange.capacityExceeded();
            }

            var images = new ArrayList<>(existing.images());
            images.add(media);
            var replacement = new StoredProduct(existing.product(), images);
            products.put(id, replacement);
            totalMediaBytes += media.byteLength();
            return MediaChange.updated(replacement.toSnapshot());
        } finally {
            lock.unlock();
        }
    }

    @Override
    public MediaChangeResult removeImage(ProductId id, UUID mediaId) {
        lock.lock();
        try {
            var existing = products.get(id);
            if (existing == null) {
                return MediaChangeResult.PRODUCT_NOT_FOUND;
            }
            for (int index = 0; index < existing.images().size(); index++) {
                if (existing.images().get(index).id().equals(mediaId)) {
                    return removeImageAt(id, existing, index);
                }
            }
            return MediaChangeResult.IMAGE_NOT_FOUND;
        } finally {
            lock.unlock();
        }
    }

    @Override
    public MediaChange reorderImages(ProductId id, List<UUID> order) {
        lock.lock();
        try {
            var existing = products.get(id);
            if (existing == null) {
                return MediaChange.productNotFound();
            }

            var byId = new LinkedHashMap<UUID, UploadedMedia>();
            existing.images().forEach(image -> byId.put(image.id(), image));
            if (order.size() != byId.size() || !new java.util.HashSet<>(order).equals(byId.keySet())) {
                return MediaChange.invalidOrder();
            }

            var replacement = new StoredProduct(existing.product(), order.stream().map(byId::get).toList());
            products.put(id, replacement);
            return MediaChange.updated(replacement.toSnapshot());
        } finally {
            lock.unlock();
        }
    }

    @Override
    public Optional<UploadedMedia> findImage(ProductId id, UUID mediaId) {
        lock.lock();
        try {
            var existing = products.get(id);
            return existing == null
                    ? Optional.empty()
                    : existing.images().stream().filter(image -> image.id().equals(mediaId)).findFirst();
        } finally {
            lock.unlock();
        }
    }

    private MediaChangeResult removeImageAt(ProductId id, StoredProduct existing, int index) {
        var images = new ArrayList<>(existing.images());
        var removed = images.remove(index);
        products.put(id, new StoredProduct(existing.product(), images));
        totalMediaBytes -= removed.byteLength();
        return MediaChangeResult.REMOVED;
    }

    long trackedMediaBytes() {
        lock.lock();
        try {
            return totalMediaBytes;
        } finally {
            lock.unlock();
        }
    }

    private record StoredProduct(Product product, List<UploadedMedia> images) {

        int mediaByteLength() {
            return images.stream().mapToInt(UploadedMedia::byteLength).sum();
        }

        ProductSnapshot toSnapshot() {
            var primary = images.isEmpty() ? null : images.get(0);
            return new ProductSnapshot(
                    product, primary == null ? null : primary.id(), primary,
                    images.stream().map(UploadedMedia::id).toList());
        }
    }

    @Override
    public List<Variant> variantsOf(ProductId id) {
        lock.lock();
        try {
            return variants.getOrDefault(id, List.of());
        } finally {
            lock.unlock();
        }
    }

    @Override
    public Map<UUID, List<Variant>> variantsOf(Collection<UUID> productIds) {
        lock.lock();
        try {
            var result = new LinkedHashMap<UUID, List<Variant>>();
            for (var productId : productIds) {
                var found = variants.get(new ProductId(productId));
                if (found != null && !found.isEmpty()) {
                    result.put(productId, found);
                }
            }
            return result;
        } finally {
            lock.unlock();
        }
    }

    @Override
    public void replaceVariants(ProductId id, List<Variant> replacement) {
        lock.lock();
        try {
            if (replacement.isEmpty()) {
                variants.remove(id);
            } else {
                variants.put(id, List.copyOf(replacement));
            }
        } finally {
            lock.unlock();
        }
    }

    /** Lower case without accents, so "cafe" finds "Café": the same rule the SQL store applies with translate(). */
    static String fold(String text) {
        return java.text.Normalizer.normalize(text, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT);
    }
}
