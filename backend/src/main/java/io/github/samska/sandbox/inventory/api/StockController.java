package io.github.samska.sandbox.inventory.api;

import java.time.Instant;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import io.github.samska.sandbox.inventory.StockAction;
import io.github.samska.sandbox.inventory.StockMovement;
import io.github.samska.sandbox.inventory.application.Inventory;
import io.github.samska.sandbox.inventory.application.UnknownStockException;
import io.github.samska.sandbox.paging.PageRequest;
import io.github.samska.sandbox.paging.PageResponse;

/** Administrator only: {@code /api/admin/**} requires the ADMIN role. */
@RestController
@RequestMapping("/api/admin/stock")
public class StockController {

    static final int DEFAULT_PAGE_SIZE = 10;

    public record AdjustRequest(StockAction action, Integer quantity, String reason) {
    }

    public record SettingsBody(Integer lowStockThreshold) {
    }

    public record MovementResponse(
            long id, int delta, int stockAfter, String reason, String actor, Instant createdAt) {

        static MovementResponse from(StockMovement movement) {
            return new MovementResponse(movement.id(), movement.delta(), movement.stockAfter(), movement.reason(),
                    movement.actor(), movement.createdAt());
        }
    }

    private final Inventory inventory;

    public StockController(Inventory inventory) {
        this.inventory = inventory;
    }

    @GetMapping("/settings")
    public SettingsBody settings() {
        return new SettingsBody(inventory.lowStockThreshold());
    }

    @PutMapping("/settings")
    public SettingsBody changeSettings(@RequestBody SettingsBody body) {
        if (body.lowStockThreshold() == null) {
            throw new IllegalArgumentException("A threshold is required");
        }
        inventory.setLowStockThreshold(body.lowStockThreshold());
        return settings();
    }

    @PostMapping("/{productId}/adjustments")
    public MovementResponse adjust(@PathVariable("productId") UUID productId, @RequestBody AdjustRequest request) {
        if (request.quantity() == null) {
            throw new IllegalArgumentException("A quantity is required");
        }
        return MovementResponse.from(
                inventory.adjust(productId, request.action(), request.quantity(), request.reason()));
    }

    @GetMapping("/{productId}/history")
    public PageResponse<MovementResponse> history(
            @PathVariable("productId") UUID productId,
            @RequestParam(name = "page", required = false) Integer page,
            @RequestParam(name = "size", required = false) Integer size) {
        var result = inventory.history(productId, PageRequest.of(page, size, DEFAULT_PAGE_SIZE));
        return PageResponse.from(result.map(MovementResponse::from));
    }

    @ExceptionHandler({IllegalArgumentException.class, HttpMessageNotReadableException.class,
            MethodArgumentTypeMismatchException.class})
    ResponseEntity<Void> badRequest() {
        return ResponseEntity.badRequest().build();
    }

    @ExceptionHandler(UnknownStockException.class)
    ResponseEntity<Void> notFound() {
        return ResponseEntity.notFound().build();
    }
}
