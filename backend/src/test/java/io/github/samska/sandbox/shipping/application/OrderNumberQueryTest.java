package io.github.samska.sandbox.shipping.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

import io.github.samska.sandbox.paging.InvalidPageRequestException;

class OrderNumberQueryTest {

    @Test
    void acceptsTheDisplayedNumberAndPlainDigits() {
        assertThat(ShipmentService.parseOrderNumber("SK-000128")).isEqualTo(128);
        assertThat(ShipmentService.parseOrderNumber(" sk-128 ")).isEqualTo(128);
        assertThat(ShipmentService.parseOrderNumber("128")).isEqualTo(128);
    }

    @Test
    void treatsABlankQueryAsNoFilter() {
        assertThat(ShipmentService.parseOrderNumber(null)).isNull();
        assertThat(ShipmentService.parseOrderNumber("  ")).isNull();
    }

    @Test
    void rejectsAnythingThatIsNotAnOrderNumber() {
        assertThatThrownBy(() -> ShipmentService.parseOrderNumber("mug"))
                .isInstanceOf(InvalidPageRequestException.class);
        assertThatThrownBy(() -> ShipmentService.parseOrderNumber("SK-12x"))
                .isInstanceOf(InvalidPageRequestException.class);
        assertThatThrownBy(() -> ShipmentService.parseOrderNumber("1234567890"))
                .isInstanceOf(InvalidPageRequestException.class);
    }
}
