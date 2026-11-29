package io.github.samska.sandbox.order;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class ShippingAddressTest {

    private static ShippingAddress address(String name, String line, String city, String postal, String country) {
        return new ShippingAddress(name, line, city, postal, country);
    }

    @Test
    void trimsEveryPartAndKeepsTheValues() {
        var address = address("  Test Buyer ", " 1 Example Street ", " Exampleville", "12345 ", " Testland ");

        assertThat(address.fullName()).isEqualTo("Test Buyer");
        assertThat(address.line()).isEqualTo("1 Example Street");
        assertThat(address.city()).isEqualTo("Exampleville");
        assertThat(address.postalCode()).isEqualTo("12345");
        assertThat(address.country()).isEqualTo("Testland");
    }

    @Test
    void requiresEveryPart() {
        assertThatIllegalArgumentException().isThrownBy(() -> address(null, "a", "b", "12345", "c"));
        assertThatIllegalArgumentException().isThrownBy(() -> address("a", " ", "b", "12345", "c"));
        assertThatIllegalArgumentException().isThrownBy(() -> address("a", "b", "", "12345", "c"));
        assertThatIllegalArgumentException().isThrownBy(() -> address("a", "b", "c", null, "c"));
        assertThatIllegalArgumentException().isThrownBy(() -> address("a", "b", "c", "12345", "  "));
    }

    @Test
    void limitsEveryPartInLength() {
        assertThat(address("n".repeat(80), "l".repeat(120), "c".repeat(60), "12345", "k".repeat(60))).isNotNull();
        assertThatIllegalArgumentException().isThrownBy(() -> address("n".repeat(81), "a", "b", "12345", "c"));
        assertThatIllegalArgumentException().isThrownBy(() -> address("a", "l".repeat(121), "b", "12345", "c"));
        assertThatIllegalArgumentException().isThrownBy(() -> address("a", "b", "c".repeat(61), "12345", "c"));
        assertThatIllegalArgumentException().isThrownBy(() -> address("a", "b", "c", "12345", "k".repeat(61)));
    }

    @Test
    void acceptsCommonPostalCodesAndRejectsOthers() {
        for (var code : new String[] {"12345", "01310-100", "SW1A 1AA", "K1A0B1"}) {
            assertThat(address("a", "b", "c", code, "d").postalCode()).isEqualTo(code);
        }
        for (var code : new String[] {"12", "1".repeat(13), "12 3!", "<x>12", "-1234", "1234-"}) {
            assertThatIllegalArgumentException().as(code).isThrownBy(() -> address("a", "b", "c", code, "d"));
        }
    }

    @Test
    void refusesControlCharacters() {
        assertThatIllegalArgumentException().isThrownBy(() -> address("a\u0000b", "b", "c", "12345", "d"));
        assertThatIllegalArgumentException().isThrownBy(() -> address("a", "b\nc", "c", "12345", "d"));
    }
}
