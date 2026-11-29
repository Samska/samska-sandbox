package io.github.samska.sandbox.catalog.csv;

import java.nio.charset.StandardCharsets;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Administrator only: {@code /api/admin/**} requires the ADMIN role. */
@RestController
@RequestMapping("/api/admin/catalog")
public class CatalogCsvController {

    private static final MediaType CSV = new MediaType("text", "csv", StandardCharsets.UTF_8);

    public record ErrorBody(String code, String message) {
    }

    private final CatalogCsvService service;

    public CatalogCsvController(CatalogCsvService service) {
        this.service = service;
    }

    @GetMapping("/export")
    public ResponseEntity<String> export() {
        return ResponseEntity.ok()
                .contentType(CSV)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"samska-catalog.csv\"")
                .header("X-Content-Type-Options", "nosniff")
                .body(service.export());
    }

    @PostMapping(value = "/import/preview", consumes = "text/csv")
    public CatalogCsvService.Preview preview(@RequestBody byte[] file) {
        return service.preview(file);
    }

    @PostMapping(value = "/import", consumes = "text/csv")
    public CatalogCsvService.Applied apply(@RequestBody byte[] file) {
        return service.apply(file);
    }

    @ExceptionHandler(CatalogCsvException.class)
    ResponseEntity<ErrorBody> invalidFile(CatalogCsvException exception) {
        return ResponseEntity.badRequest().body(new ErrorBody("invalid-file", exception.getMessage()));
    }

    @ExceptionHandler(ImportHasErrorsException.class)
    ResponseEntity<ErrorBody> hasErrors(ImportHasErrorsException exception) {
        return ResponseEntity.status(409).body(new ErrorBody("has-errors", exception.getMessage()));
    }
}
