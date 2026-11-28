package io.github.samska.sandbox.catalog.storage;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class LikePatternTest {

    @Test
    void makesWildcardsLiteral() {
        assertThat(JdbcProductStore.escapeLike("50%_off\\")).isEqualTo("50\\%\\_off\\\\");
        assertThat(JdbcProductStore.escapeLike("Mug")).isEqualTo("Mug");
    }
}
