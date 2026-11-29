package io.github.samska.sandbox.discount.storage;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import io.github.samska.sandbox.discount.DiscountCode;
import io.github.samska.sandbox.discount.application.DiscountStore;

/** Process-local codes for the {@code no-database} profile and pure unit tests. */
@Component
@Profile("no-database")
public class InMemoryDiscountStore implements DiscountStore {

    private final Map<String, DiscountCode> codes = new LinkedHashMap<>();

    @Override
    public synchronized List<DiscountCode> findAll() {
        var all = new ArrayList<>(codes.values());
        all.sort(Comparator.comparing(DiscountCode::code));
        return all;
    }

    @Override
    public synchronized Optional<DiscountCode> find(String code) {
        return Optional.ofNullable(codes.get(code));
    }

    @Override
    public synchronized boolean create(DiscountCode code) {
        return codes.putIfAbsent(code.code(), code) == null;
    }

    @Override
    public synchronized Optional<DiscountCode> update(DiscountCode code) {
        if (!codes.containsKey(code.code())) {
            return Optional.empty();
        }
        var current = codes.get(code.code());
        var changed = new DiscountCode(code.code(), code.kind(), code.value(), code.expiresOn(), code.usageLimit(),
                current.used(), code.active());
        codes.put(code.code(), changed);
        return Optional.of(changed);
    }

    @Override
    public synchronized boolean redeem(String code, LocalDate today) {
        var current = codes.get(code);
        if (current == null || current.rejection(today).isPresent()) {
            return false;
        }
        codes.put(code, new DiscountCode(current.code(), current.kind(), current.value(), current.expiresOn(),
                current.usageLimit(), current.used() + 1, current.active()));
        return true;
    }
}
