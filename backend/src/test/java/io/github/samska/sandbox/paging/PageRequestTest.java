package io.github.samska.sandbox.paging;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

class PageRequestTest {

    @Test
    void usesPageOneAndTheDefaultSizeWhenParametersAreAbsent() {
        var request = PageRequest.of(null, null, 8);

        assertThat(request.page()).isEqualTo(1);
        assertThat(request.size()).isEqualTo(8);
        assertThat(request.offset()).isZero();
    }

    @Test
    void computesTheOffsetOfALaterPage() {
        assertThat(PageRequest.of(3, 10, 8).offset()).isEqualTo(20);
    }

    @Test
    void rejectsPagesAndSizesOutsideTheLimits() {
        assertThatThrownBy(() -> PageRequest.of(0, 5, 8)).isInstanceOf(InvalidPageRequestException.class);
        assertThatThrownBy(() -> PageRequest.of(-1, 5, 8)).isInstanceOf(InvalidPageRequestException.class);
        assertThatThrownBy(() -> PageRequest.of(1, 0, 8)).isInstanceOf(InvalidPageRequestException.class);
        assertThatThrownBy(() -> PageRequest.of(1, PageRequest.MAX_SIZE + 1, 8))
                .isInstanceOf(InvalidPageRequestException.class);
        assertThatThrownBy(() -> PageRequest.of(Integer.MAX_VALUE, 5, 8))
                .isInstanceOf(InvalidPageRequestException.class);
    }

    @Test
    void slicesAListAndKeepsTheTotal() {
        List<Integer> all = IntStream.rangeClosed(1, 18).boxed().toList();

        var second = Page.of(all, new PageRequest(2, 8));
        var third = Page.of(all, new PageRequest(3, 8));
        var beyond = Page.of(all, new PageRequest(4, 8));

        assertThat(second.items()).containsExactly(9, 10, 11, 12, 13, 14, 15, 16);
        assertThat(third.items()).containsExactly(17, 18);
        assertThat(beyond.items()).isEmpty();
        assertThat(beyond.total()).isEqualTo(18);
        assertThat(beyond.page()).isEqualTo(4);
    }
}
