package io.github.samska.sandbox.account.storage;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

import io.github.samska.sandbox.account.application.TwoStepStore;

public class JdbcTwoStepStore implements TwoStepStore {

    private final JdbcClient jdbc;

    public JdbcTwoStepStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Optional<Enrollment> find(UUID accountId) {
        return jdbc.sql("SELECT secret_encrypted, enabled_at, last_used_step FROM account_two_step WHERE account_id = :id")
                .param("id", accountId)
                .query((rs, row) -> new Enrollment(
                        rs.getString("secret_encrypted"),
                        rs.getTimestamp("enabled_at").toInstant(),
                        rs.getLong("last_used_step")))
                .optional();
    }

    @Override
    @Transactional
    public void enable(UUID accountId, String secretEncrypted, Instant enabledAt, List<String> recoveryHashes) {
        jdbc.sql("""
                        INSERT INTO account_two_step (account_id, secret_encrypted, enabled_at, last_used_step)
                        VALUES (:id, :secret, :at, 0)
                        ON CONFLICT (account_id) DO UPDATE
                        SET secret_encrypted = :secret, enabled_at = :at, last_used_step = 0
                        """)
                .param("id", accountId)
                .param("secret", secretEncrypted)
                .param("at", Timestamp.from(enabledAt))
                .update();
        replaceRecoveryCodes(accountId, recoveryHashes);
    }

    @Override
    public boolean advanceStep(UUID accountId, long step) {
        return jdbc.sql("UPDATE account_two_step SET last_used_step = :step WHERE account_id = :id AND last_used_step < :step")
                .param("id", accountId)
                .param("step", step)
                .update() == 1;
    }

    @Override
    @Transactional
    public void disable(UUID accountId) {
        jdbc.sql("DELETE FROM account_recovery_codes WHERE account_id = :id").param("id", accountId).update();
        jdbc.sql("DELETE FROM account_two_step WHERE account_id = :id").param("id", accountId).update();
    }

    @Override
    @Transactional
    public void replaceRecoveryCodes(UUID accountId, List<String> hashes) {
        jdbc.sql("DELETE FROM account_recovery_codes WHERE account_id = :id").param("id", accountId).update();
        for (var hash : hashes) {
            jdbc.sql("INSERT INTO account_recovery_codes (recovery_code_id, account_id, code_hash) VALUES (:code, :id, :hash)")
                    .param("code", UUID.randomUUID())
                    .param("id", accountId)
                    .param("hash", hash)
                    .update();
        }
    }

    @Override
    public List<RecoveryCode> unusedRecoveryCodes(UUID accountId) {
        return jdbc.sql("SELECT recovery_code_id, code_hash FROM account_recovery_codes WHERE account_id = :id AND used_at IS NULL")
                .param("id", accountId)
                .query((rs, row) -> new RecoveryCode(rs.getObject("recovery_code_id", UUID.class), rs.getString("code_hash")))
                .list();
    }

    @Override
    public boolean useRecoveryCode(UUID recoveryCodeId, Instant usedAt) {
        return jdbc.sql("UPDATE account_recovery_codes SET used_at = :at WHERE recovery_code_id = :id AND used_at IS NULL")
                .param("id", recoveryCodeId)
                .param("at", Timestamp.from(usedAt))
                .update() == 1;
    }
}
