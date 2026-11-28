package io.github.samska.sandbox.security;

import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.Test;

import io.github.samska.sandbox.support.MutableClock;

import static org.assertj.core.api.Assertions.assertThat;

class SignInPenaltyTest {

    private final MutableClock clock = new MutableClock(Instant.parse("2026-11-28T10:00:00Z"));
    private final SignInPenalty penalty = new SignInPenalty(clock);

    private void fail(String client, int times) {
        for (int i = 0; i < times; i++) {
            penalty.recordFailure(client);
        }
    }

    @Test
    void theFirstFailuresCostNothing() {
        fail("a", 4);

        assertThat(penalty.check("a").allowed()).isTrue();
    }

    @Test
    void theWaitDoublesWithEachFurtherFailureUpToTheCap() {
        fail("a", 5);
        assertThat(penalty.check("a").retryAfterSeconds()).isEqualTo(60);

        clock.advance(Duration.ofMinutes(1));
        assertThat(penalty.check("a").allowed()).isTrue();
        fail("a", 1);
        assertThat(penalty.check("a").retryAfterSeconds()).isEqualTo(120);

        clock.advance(Duration.ofMinutes(2));
        fail("a", 1);
        assertThat(penalty.check("a").retryAfterSeconds()).isEqualTo(240);

        for (int i = 0; i < 10; i++) {
            clock.advance(Duration.ofMinutes(20));
            fail("a", 1);
        }
        assertThat(penalty.check("a").retryAfterSeconds()).isEqualTo(15 * 60);
    }

    @Test
    void theWaitCountsDownAsTimePasses() {
        fail("a", 5);
        clock.advance(Duration.ofSeconds(45));

        assertThat(penalty.check("a").allowed()).isFalse();
        assertThat(penalty.check("a").retryAfterSeconds()).isEqualTo(15);
    }

    @Test
    void aSuccessfulSignInClearsTheCount() {
        fail("a", 5);
        clock.advance(Duration.ofMinutes(1));

        penalty.recordSuccess("a");
        fail("a", 4);

        assertThat(penalty.check("a").allowed()).isTrue();
    }

    @Test
    void anHourWithoutFailuresForgetsThem() {
        fail("a", 5);
        clock.advance(Duration.ofHours(1));

        fail("a", 1);

        assertThat(penalty.check("a").allowed()).isTrue();
    }

    @Test
    void clientsAreIndependent() {
        fail("a", 5);

        assertThat(penalty.check("a").allowed()).isFalse();
        assertThat(penalty.check("b").allowed()).isTrue();
    }
}
