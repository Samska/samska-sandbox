package io.github.samska.sandbox.audit;

import java.time.Instant;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import io.github.samska.sandbox.paging.InvalidPageRequestException;
import io.github.samska.sandbox.paging.PageRequest;
import io.github.samska.sandbox.paging.PageResponse;

/** Administrator only ({@code /api/admin/**}), and read-only: the log has no write endpoint. */
@RestController
@RequestMapping("/api/admin/audit-log")
public class AuditController {

    static final int DEFAULT_PAGE_SIZE = 10;

    public record EntryResponse(long id, Instant occurredAt, AuditKind kind, String target, String summary,
            String actor) {

        static EntryResponse from(AuditEntry entry) {
            return new EntryResponse(entry.id(), entry.occurredAt(), entry.kind(), entry.target(), entry.summary(),
                    entry.actor());
        }
    }

    private final AuditLog log;

    public AuditController(AuditLog log) {
        this.log = log;
    }

    @GetMapping
    public PageResponse<EntryResponse> list(
            @RequestParam(name = "kind", required = false) AuditKind kind,
            @RequestParam(name = "page", required = false) Integer page,
            @RequestParam(name = "size", required = false) Integer size) {
        return PageResponse.from(log.list(kind, PageRequest.of(page, size, DEFAULT_PAGE_SIZE))
                .map(EntryResponse::from));
    }

    @ExceptionHandler({InvalidPageRequestException.class, MethodArgumentTypeMismatchException.class})
    ResponseEntity<Void> badRequest() {
        return ResponseEntity.badRequest().build();
    }
}
