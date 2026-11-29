package io.github.samska.sandbox.discount;

/** Why a code cannot be used; {@link #code()} is the stable name the API and the interface use. */
public enum DiscountRejection {
    UNKNOWN("discount-unknown"),
    INACTIVE("discount-inactive"),
    EXPIRED("discount-expired"),
    USED_UP("discount-used-up");

    private final String code;

    DiscountRejection(String code) {
        this.code = code;
    }

    public String code() {
        return code;
    }
}
