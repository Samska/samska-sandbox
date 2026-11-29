package io.github.samska.sandbox.audit;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;

/** The log of the {@code no-database} profile. The in-memory stores do not write to it; it only keeps what it is given. */
public class InMemoryAuditLog implements AuditLog {

    private final List<AuditEntry> entries = new ArrayList<>();

    @Override
    public synchronized void record(AuditKind kind, String target, String summary) {
        entries.add(0, new AuditEntry(entries.size() + 1L, Instant.now(), kind,
                AuditLog.clip(target, TARGET_MAX), AuditLog.clip(summary, SUMMARY_MAX), "Local"));
    }

    @Override
    public synchronized Page<AuditEntry> list(AuditKind kind, PageRequest request) {
        return Page.of(entries.stream().filter(entry -> kind == null || entry.kind() == kind).toList(), request);
    }
}
