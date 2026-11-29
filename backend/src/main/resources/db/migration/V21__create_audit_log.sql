-- SS-146: an append-only record of administrator changes, written in the transaction of each change.
CREATE TABLE audit_log (
    audit_id BIGSERIAL PRIMARY KEY,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    account_id UUID,
    kind VARCHAR(16) NOT NULL CHECK (kind IN ('ORDER', 'PRODUCT', 'STOCK', 'CODE', 'CATALOG')),
    target VARCHAR(120) NOT NULL,
    summary VARCHAR(240) NOT NULL
);

CREATE INDEX audit_log_kind_idx ON audit_log (kind, audit_id DESC);

-- Entries are never edited or deleted, whatever the application (or a mistake in it) tries.
CREATE FUNCTION audit_log_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'audit_log is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_no_change
    BEFORE UPDATE OR DELETE ON audit_log
    FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();
