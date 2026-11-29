package io.github.samska.sandbox.catalog.api;

import java.io.IOException;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.UUID;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import io.github.samska.sandbox.catalog.InvalidProductException;
import io.github.samska.sandbox.catalog.ProductId;
import io.github.samska.sandbox.catalog.Variant;
import io.github.samska.sandbox.catalog.application.VariantDraft;
import io.github.samska.sandbox.catalog.application.InvalidMediaException;
import io.github.samska.sandbox.catalog.application.MediaResizer;
import io.github.samska.sandbox.catalog.application.ProductApplicationService;
import io.github.samska.sandbox.catalog.application.ProductSnapshot;
import io.github.samska.sandbox.coordination.CatalogCartCoordinator;
import io.github.samska.sandbox.inventory.application.Inventory;
import io.github.samska.sandbox.paging.PageRequest;
import io.github.samska.sandbox.paging.PageResponse;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    static final int DEFAULT_STOCK = 25;
    static final int DEFAULT_PAGE_SIZE = 8;

    private final ProductApplicationService productApplicationService;
    private final CatalogCartCoordinator catalogCartCoordinator;
    private final Inventory inventory;
    private final MediaResizer mediaResizer;

    public ProductController(
            ProductApplicationService productApplicationService,
            CatalogCartCoordinator catalogCartCoordinator,
            Inventory inventory,
            MediaResizer mediaResizer) {
        this.productApplicationService = productApplicationService;
        this.catalogCartCoordinator = catalogCartCoordinator;
        this.inventory = inventory;
        this.mediaResizer = mediaResizer;
    }

    @PostMapping
    public ResponseEntity<ProductResponse> createProduct(@RequestBody CreateProductRequest request) {
        requireValidStocks(request.variants());
        var product = productApplicationService.createProduct(
                request.name(), request.description(), request.price(), request.mediaKey(),
                request.category());
        var stock = request.stock() == null ? DEFAULT_STOCK : validStock(request.stock());
        inventory.setOnHand(product.id().value(), stock, "Product created");
        var variants = saveVariants(product.id(), request.variants(), Set.of());
        var response = ProductResponse.from(
                product, null, List.of(), stockOf(stock, variants), inventory.lowStockThreshold(), variants);
        var location = URI.create("/api/products/" + response.id());

        return ResponseEntity.created(location).body(response);
    }

    @PutMapping("/{id}")
    public ProductResponse updateProduct(
            @PathVariable("id") UUID id,
            @RequestBody UpdateProductRequest request) {
        requireValidStocks(request.variants());
        var productId = new ProductId(id);
        var before = productApplicationService.variantsOf(productId).stream()
                .map(Variant::id).collect(Collectors.toSet());
        var drafts = request.variants() == null ? null : drafts(request.variants());
        var snapshot = productApplicationService.updateProduct(
                productId, request.name(), request.description(), request.price(), request.mediaKey(),
                request.category(), drafts);
        if (request.stock() != null) {
            inventory.setOnHand(id, validStock(request.stock()), "Edited in the Product form");
        }

        if (drafts != null) {
            storeVariantStock(request.variants(), productApplicationService.variantsOf(productId), before);
        }

        return response(snapshot);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteProduct(@PathVariable("id") UUID id) {
        var variantIds = productApplicationService.variantsOf(new ProductId(id)).stream().map(Variant::id).toList();
        catalogCartCoordinator.deleteProduct(id);
        inventory.remove(id);
        variantIds.forEach(inventory::remove);

        return ResponseEntity.noContent().build();
    }

    @PutMapping(path = "/{id}/media", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProductResponse uploadProductMedia(
            @PathVariable("id") UUID id,
            @RequestParam("file") MultipartFile file) {
        var snapshot = productApplicationService.uploadMedia(new ProductId(id), readBytes(file));

        return response(snapshot);
    }

    @DeleteMapping("/{id}/media")
    public ResponseEntity<Void> removeProductMedia(@PathVariable("id") UUID id) {
        productApplicationService.removeMedia(new ProductId(id));

        return ResponseEntity.noContent().build();
    }

    @PostMapping(path = "/{id}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ProductResponse> addProductImage(
            @PathVariable("id") UUID id,
            @RequestParam("file") MultipartFile file) {
        var snapshot = productApplicationService.addImage(new ProductId(id), readBytes(file));

        return ResponseEntity.status(201).body(response(snapshot));
    }

    @PutMapping("/{id}/images/order")
    public ProductResponse reorderProductImages(
            @PathVariable("id") UUID id,
            @RequestBody ImageOrderRequest request) {
        return response(productApplicationService.reorderImages(new ProductId(id), request.imageIds()));
    }

    @DeleteMapping("/{id}/images/{mediaId}")
    public ProductResponse removeProductImage(
            @PathVariable("id") UUID id,
            @PathVariable("mediaId") UUID mediaId) {
        return response(productApplicationService.removeImage(new ProductId(id), mediaId));
    }

    @GetMapping("/{id}/media/{mediaId}")
    public ResponseEntity<byte[]> getProductMedia(
            @PathVariable("id") UUID id,
            @PathVariable("mediaId") UUID mediaId,
            @RequestParam(name = "w", required = false) Integer width) {
        var media = productApplicationService.getMedia(new ProductId(id), mediaId);
        // A replaced image gets a new ID, so one ID never changes content and may be cached for good.
        var bytes = width == null ? media.jpegBytes() : mediaResizer.resize(media.jpegBytes(), width);

        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_JPEG)
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=31536000, immutable")
                .body(bytes);
    }

    @GetMapping("/{id}")
    public ProductResponse getProduct(@PathVariable("id") UUID id) {
        var snapshot = productApplicationService.getSnapshot(new ProductId(id));

        return response(snapshot);
    }

    @GetMapping
    public PageResponse<ProductResponse> listProducts(
            @RequestParam(name = "page", required = false) Integer page,
            @RequestParam(name = "size", required = false) Integer size,
            @RequestParam(name = "q", required = false) String query,
            @RequestParam(name = "category", required = false) String category,
            @RequestParam(name = "sort", required = false) String sort) {
        var result = productApplicationService.listProducts(
                query, category, sort, PageRequest.of(page, size, DEFAULT_PAGE_SIZE));
        var responses = responses(result.items());
        return PageResponse.from(new io.github.samska.sandbox.paging.Page<>(
                responses, result.page(), result.size(), result.total()));
    }

    private static int validStock(int stock) {
        if (stock < 0 || stock > Inventory.MAX_ON_HAND) {
            throw new InvalidProductException("Stock must be between 0 and " + Inventory.MAX_ON_HAND);
        }
        return stock;
    }

    private ProductResponse response(ProductSnapshot snapshot) {
        return responses(List.of(snapshot)).get(0);
    }

    /** The Products as the API returns them, reading all stock in one go; a variant Product sums its variants. */
    private List<ProductResponse> responses(List<ProductSnapshot> snapshots) {
        var productIds = snapshots.stream().map(snapshot -> snapshot.product().id().value()).toList();
        var variantsByProduct = productApplicationService.variantsOf(productIds);
        var stockKeys = new ArrayList<UUID>(productIds);
        variantsByProduct.values().forEach(list -> list.forEach(variant -> stockKeys.add(variant.id())));
        var available = inventory.available(stockKeys);
        var threshold = inventory.lowStockThreshold();
        return snapshots.stream().map(snapshot -> {
            var product = snapshot.product();
            var variants = variantsByProduct.getOrDefault(product.id().value(), List.<Variant>of()).stream()
                    .map(variant -> VariantResponse.from(
                            variant, product.price(), available.getOrDefault(variant.id(), 0), threshold))
                    .toList();
            return ProductResponse.from(
                    product, snapshot.uploadedMediaId(), snapshot.imageIds(),
                    stockOf(available.getOrDefault(product.id().value(), 0), variants), threshold, variants);
        }).toList();
    }

    /** A Product with variants has no stock of its own: it is the sum of its variants. */
    private static int stockOf(int productStock, List<VariantResponse> variants) {
        return variants.isEmpty() ? productStock : variants.stream().mapToInt(VariantResponse::stock).sum();
    }

    /** Refuses a stock out of range before anything is stored. */
    private static void requireValidStocks(List<VariantRequest> requested) {
        if (requested != null) {
            requested.stream().map(VariantRequest::stock).filter(java.util.Objects::nonNull)
                    .forEach(ProductController::validStock);
        }
    }

    private static List<VariantDraft> drafts(List<VariantRequest> requested) {
        return requested.stream()
                .map(variant -> new VariantDraft(variant.id(), variant.size(), variant.colour(), variant.priceDelta()))
                .toList();
    }

    /** Stores a new Product's variants with their stock. */
    private List<VariantResponse> saveVariants(ProductId id, List<VariantRequest> requested, Set<UUID> before) {
        if (requested == null) {
            return List.of();
        }

        var product = productApplicationService.getProduct(id);
        var saved = productApplicationService.replaceVariants(id, drafts(requested));
        storeVariantStock(requested, saved, before);
        return saved.stream()
                .map(variant -> VariantResponse.from(
                        variant, product.price(), inventory.available(variant.id()), inventory.lowStockThreshold()))
                .toList();
    }

    /**
     * Writes each variant's units on hand; variants that were left out lose their stock. A new variant
     * without a stock starts at zero. {@code saved} is in the order of {@code requested}.
     */
    private void storeVariantStock(List<VariantRequest> requested, List<Variant> saved, Set<UUID> before) {
        var kept = saved.stream().map(Variant::id).collect(Collectors.toSet());
        before.stream().filter(variantId -> !kept.contains(variantId)).forEach(inventory::remove);
        for (int index = 0; index < saved.size(); index++) {
            var variant = saved.get(index);
            var stock = requested.get(index).stock();
            if (stock != null) {
                inventory.setOnHand(variant.id(), validStock(stock),
                        before.contains(variant.id()) ? "Edited in the Product form" : "Variant created");
            } else if (!before.contains(variant.id())) {
                inventory.setOnHand(variant.id(), 0, "Variant created");
            }
        }
    }

    private static byte[] readBytes(MultipartFile file) {
        try {
            return file.getBytes();
        } catch (IOException exception) {
            throw new InvalidMediaException();
        }
    }
}
