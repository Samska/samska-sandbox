package io.github.samska.sandbox.discount.storage;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

import io.github.samska.sandbox.audit.AuditKind;
import io.github.samska.sandbox.audit.AuditLog;
import io.github.samska.sandbox.discount.DiscountCode;
import io.github.samska.sandbox.discount.DiscountKind;
import io.github.samska.sandbox.discount.application.DiscountStore;

public class JdbcDiscountStore implements DiscountStore {

    private static final String COLUMNS = "code, kind, value, expires_on, usage_limit, used_count, active";

    private final JdbcClient jdbc;
    private final AuditLog audit;

    public JdbcDiscountStore(JdbcClient jdbc, AuditLog audit) {
        this.jdbc = jdbc;
        this.audit = audit;
    }

    @Override
    @Transactional(readOnly = true)
    public List<DiscountCode> findAll() {
        return jdbc.sql("SELECT " + COLUMNS + " FROM discount_codes ORDER BY code")
                .query(JdbcDiscountStore::map)
                .list();
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<DiscountCode> find(String code) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM discount_codes WHERE code = :code")
                .param("code", code)
                .query(JdbcDiscountStore::map)
                .optional();
    }

    @Override
    @Transactional
    public boolean create(DiscountCode code) {
        boolean created = jdbc.sql("""
                        INSERT INTO discount_codes (code, kind, value, expires_on, usage_limit, used_count, active)
                        VALUES (:code, :kind, :value, :expiresOn, :usageLimit, 0, :active)
                        ON CONFLICT (code) DO NOTHING
                        """)
                .param("code", code.code())
                .param("kind", code.kind().name())
                .param("value", code.value())
                .param("expiresOn", code.expiresOn(), java.sql.Types.DATE)
                .param("usageLimit", code.usageLimit(), java.sql.Types.INTEGER)
                .param("active", code.active())
                .update() > 0;
        if (created) {
            audit.record(AuditKind.CODE, "Code " + code.code(), "Created " + describe(code));
        }
        return created;
    }

    private static String describe(DiscountCode code) {
        return (code.kind() == DiscountKind.PERCENT ? code.value().stripTrailingZeros().toPlainString() + "%"
                        : code.value().toPlainString())
                + (code.usageLimit() == null ? "" : " · limit " + code.usageLimit())
                + (code.expiresOn() == null ? "" : " · until " + code.expiresOn())
                + (code.active() ? "" : " · inactive");
    }

    private static String changes(DiscountCode before, DiscountCode after) {
        var parts = new java.util.ArrayList<String>();
        if (before.active() != after.active()) {
            parts.add(after.active() ? "Activated" : "Deactivated");
        }
        if (before.kind() != after.kind() || before.value().compareTo(after.value()) != 0
                || !java.util.Objects.equals(before.usageLimit(), after.usageLimit())
                || !java.util.Objects.equals(before.expiresOn(), after.expiresOn())) {
            parts.add(describe(before) + " → " + describe(after));
        }
        return String.join("; ", parts);
    }

    @Override
    @Transactional
    public Optional<DiscountCode> update(DiscountCode code) {
        var before = find(code.code());
        int changed = jdbc.sql("""
                        UPDATE discount_codes
                        SET kind = :kind, value = :value, expires_on = :expiresOn, usage_limit = :usageLimit,
                            active = :active
                        WHERE code = :code
                        """)
                .param("code", code.code())
                .param("kind", code.kind().name())
                .param("value", code.value())
                .param("expiresOn", code.expiresOn(), java.sql.Types.DATE)
                .param("usageLimit", code.usageLimit(), java.sql.Types.INTEGER)
                .param("active", code.active())
                .update();
        var after = changed == 0 ? Optional.<DiscountCode>empty() : find(code.code());
        if (before.isPresent() && after.isPresent()) {
            var summary = changes(before.get(), after.get());
            if (!summary.isEmpty()) {
                audit.record(AuditKind.CODE, "Code " + code.code(), summary);
            }
        }
        return after;
    }

    /** One statement, so two Orders cannot both take the last use: the row lock makes the second one re-check. */
    @Override
    @Transactional
    public boolean redeem(String code, LocalDate today) {
        return jdbc.sql("""
                        UPDATE discount_codes SET used_count = used_count + 1
                        WHERE code = :code AND active
                          AND (expires_on IS NULL OR expires_on >= :today)
                          AND (usage_limit IS NULL OR used_count < usage_limit)
                        """)
                .param("code", code)
                .param("today", today)
                .update() > 0;
    }

    private static DiscountCode map(java.sql.ResultSet resultSet, int rowNumber) throws java.sql.SQLException {
        var expires = resultSet.getObject("expires_on", LocalDate.class);
        var limit = resultSet.getObject("usage_limit", Integer.class);
        return new DiscountCode(
                resultSet.getString("code"),
                DiscountKind.valueOf(resultSet.getString("kind")),
                resultSet.getBigDecimal("value"),
                expires,
                limit,
                resultSet.getInt("used_count"),
                resultSet.getBoolean("active"));
    }
}
