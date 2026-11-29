package io.github.samska.sandbox.catalog.api;

import java.io.IOException;
import java.net.URI;
import java.util.List;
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
import io.github.samska.sandbox.catalog.application.InvalidMediaException;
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

    public ProductController(
            ProductApplicationService productApplicationService,
            CatalogCartCoordinator catalogCartCoordinator,
            Inventory inventory) {
        this.productApplicationService = productApplicationService;
        this.catalogCartCoordinator = catalogCartCoordinator;
        this.inventory = inventory;
    }

    @PostMapping
    public ResponseEntity<ProductResponse> createProduct(@RequestBody CreateProductRequest request) {
        var product = productApplicationService.createProduct(
                request.name(), request.description(), request.price(), request.mediaKey(),
                request.category());
        var stock = request.stock() == null ? DEFAULT_STOCK : validStock(request.stock());
        inventory.setOnHand(product.id().value(), stock, "Product created");
        var response = ProductResponse.from(product, null, List.of(), stock, inventory.lowStockThreshold());
        var location = URI.create("/api/products/" + response.id());

        return ResponseEntity.created(location).body(response);
    }

    @PutMapping("/{id}")
    public ProductResponse updateProduct(
            @PathVariable("id") UUID id,
            @RequestBody UpdateProductRequest request) {
        var snapshot = productApplicationService.updateProduct(
                new ProductId(id), request.name(), request.description(), request.price(), request.mediaKey(),
                request.category());
        if (request.stock() != null) {
            inventory.setOnHand(id, validStock(request.stock()), "Edited in the Product form");
        }

        return response(snapshot);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteProduct(@PathVariable("id") UUID id) {
        catalogCartCoordinator.deleteProduct(id);
        inventory.remove(id);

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
            @PathVariable("mediaId") UUID mediaId) {
        var media = productApplicationService.getMedia(new ProductId(id), mediaId);

        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_JPEG)
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(media.jpegBytes());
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
        var available = inventory.available(
                result.items().stream().map(snapshot -> snapshot.product().id().value()).toList());
        var threshold = inventory.lowStockThreshold();

        return PageResponse.from(result.map(snapshot -> ProductResponse.from(
                snapshot.product(),
                snapshot.uploadedMediaId(),
                snapshot.imageIds(),
                available.getOrDefault(snapshot.product().id().value(), 0),
                threshold)));
    }

    private static int validStock(int stock) {
        if (stock < 0 || stock > Inventory.MAX_ON_HAND) {
            throw new InvalidProductException("Stock must be between 0 and " + Inventory.MAX_ON_HAND);
        }
        return stock;
    }

    private ProductResponse response(ProductSnapshot snapshot) {
        return ProductResponse.from(
                snapshot.product(), snapshot.uploadedMediaId(), snapshot.imageIds(),
                inventory.available(snapshot.product().id().value()), inventory.lowStockThreshold());
    }

    private static byte[] readBytes(MultipartFile file) {
        try {
            return file.getBytes();
        } catch (IOException exception) {
            throw new InvalidMediaException();
        }
    }
}
