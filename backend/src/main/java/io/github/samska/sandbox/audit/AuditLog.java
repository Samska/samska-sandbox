package io.github.samska.sandbox.audit;

import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;

/**
 * An append-only record of administrator changes (SS-146). There is no way to edit or delete an entry.
 * {@link #record} must be called inside the transaction of the change it describes, so a change that
 * fails leaves no entry and a change that succeeds always has exactly one.
 */
public interface AuditLog {

    int TARGET_MAX = 120;
    int SUMMARY_MAX = 240;

    /** Appends one entry. The target and summary carry names and amounts, never secrets or personal data. */
    void record(AuditKind kind, String target, String summary);

    /** Newest first, optionally only one kind. */
    Page<AuditEntry> list(AuditKind kind, PageRequest request);

    /** Shortens text to a column's limit, so a long product name cannot make a change fail. */
    static String clip(String text, int max) {
        return text.length() <= max ? text : text.substring(0, max - 1) + "…";
    }
}
