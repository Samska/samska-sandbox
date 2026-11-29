package io.github.samska.sandbox.audit;

import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

import io.github.samska.sandbox.account.CurrentAccount;
import io.github.samska.sandbox.paging.Page;
import io.github.samska.sandbox.paging.PageRequest;

public class JdbcAuditLog implements AuditLog {

    private static final String SYSTEM = "System";

    private final JdbcClient jdbc;
    private final CurrentAccount currentAccount;

    public JdbcAuditLog(JdbcClient jdbc, CurrentAccount currentAccount) {
        this.jdbc = jdbc;
        this.currentAccount = currentAccount;
    }

    /** Joins the caller's transaction; run on its own it would not be atomic with the change. */
    @Override
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public void record(AuditKind kind, String target, String summary) {
        var accountId = accountId();
        if (accountId == null) {
            // Not made through a request (the sample seed), so not an administrator's action.
            return;
        }
        jdbc.sql("""
                        INSERT INTO audit_log (account_id, kind, target, summary)
                        VALUES (:accountId, :kind, :target, :summary)
                        """)
                .param("accountId", accountId, java.sql.Types.OTHER)
                .param("kind", kind.name())
                .param("target", AuditLog.clip(target, TARGET_MAX))
                .param("summary", AuditLog.clip(summary, SUMMARY_MAX))
                .update();
    }

    @Override
    @Transactional(readOnly = true)
    public Page<AuditEntry> list(AuditKind kind, PageRequest request) {
        var filter = kind == null ? "" : "WHERE l.kind = :kind";
        var count = jdbc.sql("SELECT count(*) FROM audit_log l " + filter);
        var rows = jdbc.sql("""
                SELECT l.audit_id, l.occurred_at, l.kind, l.target, l.summary,
                       COALESCE(a.display_name, :system) AS actor
                FROM audit_log l LEFT JOIN accounts a ON a.account_id = l.account_id
                """ + filter + """
                 ORDER BY l.audit_id DESC
                LIMIT :limit OFFSET :offset
                """);
        if (kind != null) {
            count = count.param("kind", kind.name());
            rows = rows.param("kind", kind.name());
        }
        var total = count.query(Long.class).single();
        var items = rows.param("system", SYSTEM)
                .param("limit", request.size())
                .param("offset", request.offset())
                .query((rs, n) -> new AuditEntry(
                        rs.getLong("audit_id"),
                        rs.getTimestamp("occurred_at").toInstant(),
                        AuditKind.valueOf(rs.getString("kind")),
                        rs.getString("target"),
                        rs.getString("summary"),
                        rs.getString("actor")))
                .list();
        return new Page<>(items, request.page(), request.size(), total);
    }

    /** The signed-in account, or none when the change is not made by a request (for example the sample seed). */
    private UUID accountId() {
        try {
            return currentAccount.id();
        } catch (IllegalStateException exception) {
            return null;
        }
    }
}
