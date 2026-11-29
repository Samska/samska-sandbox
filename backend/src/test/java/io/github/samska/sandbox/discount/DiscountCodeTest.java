package io.github.samska.sandbox.discount;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DiscountCodeTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 11, 29);

    private static DiscountCode percent(String value) {
        return new DiscountCode("WELCOME10", DiscountKind.PERCENT, new BigDecimal(value), null, null, 0, true);
    }

    private static DiscountCode fixed(String value) {
        return new DiscountCode("FLAT5", DiscountKind.FIXED, new BigDecimal(value), null, null, 0, true);
    }

    @Test
    void aCodeIsTrimmedAndStoredInCapitals() {
        var code = new DiscountCode(" welcome10 ", DiscountKind.PERCENT, BigDecimal.TEN, null, null, 0, true);

        assertThat(code.code()).isEqualTo("WELCOME10");
        assertThat(DiscountCode.normalize("  spring15\t")).isEqualTo("SPRING15");
        assertThat(DiscountCode.normalize(null)).isEmpty();
    }

    @Test
    void refusesACodeOrValueOutOfRange() {
        for (var bad : new String[] {"", "AB", "has space", "TOO-LONG-CODE", "A".repeat(21), "ÇÃO123"}) {
            assertThatThrownBy(() -> new DiscountCode(bad, DiscountKind.FIXED, BigDecimal.ONE, null, null, 0, true))
                    .isInstanceOf(InvalidDiscountException.class);
        }
        for (var bad : new String[] {"0", "-5", "100.01", "10.005"}) {
            assertThatThrownBy(() -> percent(bad)).isInstanceOf(InvalidDiscountException.class);
        }
        assertThatThrownBy(() -> fixed("100000.01")).isInstanceOf(InvalidDiscountException.class);
        assertThatThrownBy(() -> new DiscountCode("OKAY1", DiscountKind.FIXED, BigDecimal.ONE, null, 0, 0, true))
                .isInstanceOf(InvalidDiscountException.class);
        assertThatThrownBy(() -> new DiscountCode("OKAY1", null, BigDecimal.ONE, null, null, 0, true))
                .isInstanceOf(InvalidDiscountException.class);
    }

    @Test
    void aPercentageIsRoundedHalfUpToCents() {
        assertThat(percent("10").discountFor(new BigDecimal("59.80"))).isEqualByComparingTo("5.98");
        assertThat(percent("15").discountFor(new BigDecimal("0.10"))).isEqualByComparingTo("0.02"); // 0.015 up
        assertThat(percent("33.33").discountFor(new BigDecimal("10.00"))).isEqualByComparingTo("3.33");
        assertThat(percent("10").discountFor(new BigDecimal("0.05"))).isEqualByComparingTo("0.01"); // 0.005 up
    }

    @Test
    void aDiscountNeverMakesTheTotalNegative() {
        assertThat(fixed("5.00").discountFor(new BigDecimal("3.20"))).isEqualByComparingTo("3.20");
        assertThat(fixed("5.00").discountFor(new BigDecimal("12.00"))).isEqualByComparingTo("5.00");
        assertThat(percent("100").discountFor(new BigDecimal("9.99"))).isEqualByComparingTo("9.99");
        assertThat(percent("10").discountFor(BigDecimal.ZERO)).isEqualByComparingTo("0.00");
    }

    @Test
    void explainsWhyACodeCannotBeUsed() {
        assertThat(percent("10").rejection(TODAY)).isEmpty();
        assertThat(new DiscountCode("OLD2025", DiscountKind.FIXED, BigDecimal.ONE, null, null, 0, false).rejection(TODAY))
                .contains(DiscountRejection.INACTIVE);
        assertThat(new DiscountCode("OLD2025", DiscountKind.FIXED, BigDecimal.ONE, TODAY.minusDays(1), null, 0, true)
                .rejection(TODAY)).contains(DiscountRejection.EXPIRED);
        assertThat(new DiscountCode("LAST1", DiscountKind.FIXED, BigDecimal.ONE, TODAY, null, 0, true).rejection(TODAY))
                .as("the last day still counts").isEmpty();
        assertThat(new DiscountCode("FULL1", DiscountKind.FIXED, BigDecimal.ONE, null, 3, 3, true).rejection(TODAY))
                .contains(DiscountRejection.USED_UP);
        assertThat(new DiscountCode("FREE1", DiscountKind.FIXED, BigDecimal.ONE, null, 3, 2, true).rejection(TODAY))
                .isEmpty();
    }
}
