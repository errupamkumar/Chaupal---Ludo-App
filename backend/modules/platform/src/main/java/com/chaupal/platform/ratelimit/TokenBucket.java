package com.chaupal.platform.ratelimit;

import java.time.Clock;
import java.time.Instant;

/**
 * A classic token bucket: up to {@code capacity} actions in a burst, refilled at {@code
 * refillPerSecond}. Thread-safe.
 */
public final class TokenBucket {

  private final double capacity;
  private final double refillPerNano;
  private final Clock clock;
  private double tokens;
  private long lastRefillNanos;

  public TokenBucket(int capacity, double refillPerSecond, Clock clock) {
    if (capacity < 1 || refillPerSecond <= 0) {
      throw new IllegalArgumentException("capacity >= 1 and refillPerSecond > 0 are required");
    }
    this.capacity = capacity;
    this.refillPerNano = refillPerSecond / 1_000_000_000d;
    this.clock = clock;
    this.tokens = capacity;
    this.lastRefillNanos = nanos();
  }

  /** Takes one token if available. */
  public synchronized boolean tryConsume() {
    long now = nanos();
    tokens = Math.min(capacity, tokens + (now - lastRefillNanos) * refillPerNano);
    lastRefillNanos = now;
    if (tokens >= 1) {
      tokens -= 1;
      return true;
    }
    return false;
  }

  private long nanos() {
    Instant now = clock.instant(); // one reading, so seconds and nanos belong together
    return now.getEpochSecond() * 1_000_000_000L + now.getNano();
  }
}
