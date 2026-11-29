package io.github.samska.sandbox.order.application;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class OrderNoteTest {

    @Test
    void aBlankNoteMeansNone() {
        assertThat(OrderApplicationService.normalizedNote(null)).isNull();
        assertThat(OrderApplicationService.normalizedNote("   \n ")).isNull();
    }

    @Test
    void trimsTheNoteAndKeepsLineBreaks() {
        assertThat(OrderApplicationService.normalizedNote("  Leave at the door.\nThanks  "))
                .isEqualTo("Leave at the door.\nThanks");
    }

    @Test
    void limitsTheNoteTo200Characters() {
        assertThat(OrderApplicationService.normalizedNote("n".repeat(200))).hasSize(200);
        assertThatIllegalArgumentException()
                .isThrownBy(() -> OrderApplicationService.normalizedNote("n".repeat(201)));
    }

    @Test
    void refusesControlCharactersOtherThanLineBreaks() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> OrderApplicationService.normalizedNote("bad\u0007note"));
    }
}
