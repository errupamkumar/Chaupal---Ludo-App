package com.chaupal.platform.ratelimit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("NFR-Security")
class RateLimitersTest {

  /** A clock the test moves by hand. */
  static final class ManualClock extends Clock {
    private Instant now = Instant.parse("2026-10-01T00:00:00Z");

    void advance(Duration d) {
      now = now.plus(d);
    }

    @Override
    public ZoneId getZone() {
      return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
      return this;
    }

    @Override
    public Instant instant() {
      return now;
    }
  }

  @Test
  void tokenBucketAllowsABurstThenRefillsOverTime() {
    ManualClock clock = new ManualClock();
    TokenBucket bucket = new TokenBucket(3, 2.0, clock);

    assertThat(bucket.tryConsume()).isTrue();
    assertThat(bucket.tryConsume()).isTrue();
    assertThat(bucket.tryConsume()).isTrue();
    assertThat(bucket.tryConsume()).isFalse();

    clock.advance(Duration.ofMillis(500)); // +1 token at 2/s
    assertThat(bucket.tryConsume()).isTrue();
    assertThat(bucket.tryConsume()).isFalse();

    clock.advance(Duration.ofSeconds(10)); // refills only up to capacity
    assertThat(bucket.tryConsume()).isTrue();
    assertThat(bucket.tryConsume()).isTrue();
    assertThat(bucket.tryConsume()).isTrue();
    assertThat(bucket.tryConsume()).isFalse();
  }

  @Test
  void windowLimiterCountsPerKeyAndResetsInTheNextWindow() {
    ManualClock clock = new ManualClock();
    WindowLimiter<String> limiter = new WindowLimiter<>(2, Duration.ofMinutes(1), clock);

    assertThat(limiter.tryAcquire("a")).isTrue();
    assertThat(limiter.isBlocked("a")).isFalse();
    assertThat(limiter.tryAcquire("a")).isTrue();
    assertThat(limiter.isBlocked("a")).isTrue();
    assertThat(limiter.tryAcquire("a")).isFalse();
    assertThat(limiter.tryAcquire("b")).isTrue();

    clock.advance(Duration.ofMinutes(1));
    assertThat(limiter.isBlocked("a")).isFalse();
    assertThat(limiter.tryAcquire("a")).isTrue();
    assertThat(limiter.trackedKeys()).isEqualTo(1); // "b" from the old window was purged
  }

  @Test
  void rejectsNonsenseSettings() {
    Clock clock = new ManualClock();
    assertThatIllegalArgumentException().isThrownBy(() -> new TokenBucket(0, 1, clock));
    assertThatIllegalArgumentException().isThrownBy(() -> new TokenBucket(1, 0, clock));
    assertThatIllegalArgumentException()
        .isThrownBy(() -> new WindowLimiter<String>(0, Duration.ofSeconds(1), clock));
    assertThatIllegalArgumentException()
        .isThrownBy(() -> new WindowLimiter<String>(1, Duration.ZERO, clock));
  }
}
