package io.github.samska.sandbox.audit;

import java.time.Instant;

/** One record of the log: what changed, a short before/after summary, who and when. */
public record AuditEntry(long id, Instant occurredAt, AuditKind kind, String target, String summary, String actor) {
}
