package io.github.samska.sandbox.discount.application;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import io.github.samska.sandbox.discount.DiscountCode;

public interface DiscountStore {

    List<DiscountCode> findAll();

    Optional<DiscountCode> find(String code);

    /** Stores a new code; false when the code already exists. */
    boolean create(DiscountCode code);

    /** Replaces everything but the code and its use count; empty when there is no such code. */
    Optional<DiscountCode> update(DiscountCode code);

    /**
     * Counts one use, atomically: it succeeds only while the code is active, not past its last day and under its
     * usage limit, so concurrent Orders can never pass the limit. Runs in the caller's transaction.
     */
    boolean redeem(String code, LocalDate today);
}
