package io.github.samska.sandbox.discount.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

import org.springframework.stereotype.Service;

import io.github.samska.sandbox.discount.DiscountCode;
import io.github.samska.sandbox.discount.DiscountKind;
import io.github.samska.sandbox.discount.DiscountRejection;

@Service
public class DiscountApplicationService implements Discounts {

    private final DiscountStore store;
    private final Clock clock = Clock.systemUTC();

    public DiscountApplicationService(DiscountStore store) {
        this.store = store;
    }

    public List<DiscountCode> list() {
        return store.findAll();
    }

    public DiscountCode create(
            String code, DiscountKind kind, BigDecimal value, LocalDate expiresOn, Integer usageLimit) {
        var created = new DiscountCode(code, kind, value, expiresOn, usageLimit, 0, true);
        if (!store.create(created)) {
            throw new DiscountCodeExistsException();
        }
        return created;
    }

    public DiscountCode update(
            String code, DiscountKind kind, BigDecimal value, LocalDate expiresOn, Integer usageLimit,
            Boolean active) {
        var current = store.find(DiscountCode.normalize(code)).orElseThrow(DiscountCodeNotFoundException::new);
        var changed = new DiscountCode(current.code(), kind, value, expiresOn, usageLimit, current.used(),
                active == null ? current.active() : active);
        return store.update(changed).orElseThrow(DiscountCodeNotFoundException::new);
    }

    @Override
    public BigDecimal quote(String code, BigDecimal subtotal) {
        var found = store.find(DiscountCode.normalize(code))
                .orElseThrow(() -> new DiscountRejectedException(DiscountRejection.UNKNOWN));
        found.rejection(today()).ifPresent(reason -> {
            throw new DiscountRejectedException(reason);
        });
        return found.discountFor(subtotal);
    }

    @Override
    public BigDecimal redeem(String code, BigDecimal subtotal) {
        var normalized = DiscountCode.normalize(code);
        if (!store.redeem(normalized, today())) {
            // Say why: unknown, inactive, expired or used up.
            var found = store.find(normalized)
                    .orElseThrow(() -> new DiscountRejectedException(DiscountRejection.UNKNOWN));
            throw new DiscountRejectedException(found.rejection(today()).orElse(DiscountRejection.USED_UP));
        }
        return store.find(normalized).orElseThrow().discountFor(subtotal);
    }

    private LocalDate today() {
        return LocalDate.now(clock.withZone(ZoneOffset.UTC));
    }
}
