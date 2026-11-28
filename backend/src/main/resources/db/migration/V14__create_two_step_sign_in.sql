-- Optional two-step sign-in (TOTP) for the administrator (SS-115).
-- The secret is stored encrypted (AES-GCM); last_used_step blocks replaying an accepted code.
CREATE TABLE account_two_step (
    account_id UUID PRIMARY KEY REFERENCES accounts (account_id) ON DELETE CASCADE,
    secret_encrypted TEXT NOT NULL,
    enabled_at TIMESTAMPTZ NOT NULL,
    last_used_step BIGINT NOT NULL DEFAULT 0
);

-- Recovery codes are stored as password hashes and each one works once.
CREATE TABLE account_recovery_codes (
    recovery_code_id UUID PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts (account_id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    used_at TIMESTAMPTZ
);

CREATE INDEX account_recovery_codes_account ON account_recovery_codes (account_id);
