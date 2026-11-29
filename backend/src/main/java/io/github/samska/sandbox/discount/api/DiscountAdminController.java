package io.github.samska.sandbox.discount.api;

import java.math.BigDecimal;
import java.net.URI;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.github.samska.sandbox.discount.DiscountCode;
import io.github.samska.sandbox.discount.DiscountKind;
import io.github.samska.sandbox.discount.InvalidDiscountException;
import io.github.samska.sandbox.discount.application.DiscountApplicationService;
import io.github.samska.sandbox.discount.application.DiscountCodeExistsException;
import io.github.samska.sandbox.discount.application.DiscountCodeNotFoundException;

/** Administrator only: {@code /api/admin/**} requires the ADMIN role. */
@RestController
@RequestMapping("/api/admin/discount-codes")
public class DiscountAdminController {

    /** {@code expiresOn} is an ISO date (the last day the code can be used) or null; {@code active} defaults to true. */
    public record CodeBody(
            String code, DiscountKind kind, BigDecimal value, String expiresOn, Integer usageLimit, Boolean active) {
    }

    public record CodeResponse(
            String code, DiscountKind kind, BigDecimal value, String expiresOn, Integer usageLimit, int used,
            boolean active) {

        static CodeResponse from(DiscountCode code) {
            return new CodeResponse(code.code(), code.kind(), code.value(),
                    code.expiresOn() == null ? null : code.expiresOn().toString(), code.usageLimit(), code.used(),
                    code.active());
        }
    }

    public record ErrorBody(String code, String message) {
    }

    private final DiscountApplicationService service;

    public DiscountAdminController(DiscountApplicationService service) {
        this.service = service;
    }

    @GetMapping
    public List<CodeResponse> list() {
        return service.list().stream().map(CodeResponse::from).toList();
    }

    @PostMapping
    public ResponseEntity<CodeResponse> create(@RequestBody CodeBody body) {
        var created = service.create(body.code(), body.kind(), body.value(), date(body.expiresOn()), body.usageLimit());
        if (Boolean.FALSE.equals(body.active())) {
            created = service.update(created.code(), created.kind(), created.value(), created.expiresOn(),
                    created.usageLimit(), false);
        }
        return ResponseEntity.created(URI.create("/api/admin/discount-codes/" + created.code()))
                .body(CodeResponse.from(created));
    }

    @PutMapping("/{code}")
    public CodeResponse update(@PathVariable("code") String code, @RequestBody CodeBody body) {
        return CodeResponse.from(service.update(
                code, body.kind(), body.value(), date(body.expiresOn()), body.usageLimit(), body.active()));
    }

    private static LocalDate date(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return LocalDate.parse(value.strip());
        } catch (DateTimeParseException exception) {
            throw new InvalidDiscountException("The expiry is a date such as 2027-03-31");
        }
    }

    @ExceptionHandler({InvalidDiscountException.class, HttpMessageNotReadableException.class})
    ResponseEntity<ErrorBody> invalid(Exception exception) {
        var message = exception instanceof InvalidDiscountException ? exception.getMessage() : "Invalid request";
        return ResponseEntity.badRequest().body(new ErrorBody("invalid", message));
    }

    @ExceptionHandler(DiscountCodeExistsException.class)
    ResponseEntity<ErrorBody> exists(DiscountCodeExistsException exception) {
        return ResponseEntity.status(409).body(new ErrorBody("code-exists", exception.getMessage()));
    }

    @ExceptionHandler(DiscountCodeNotFoundException.class)
    ResponseEntity<Void> notFound() {
        return ResponseEntity.notFound().build();
    }
}
