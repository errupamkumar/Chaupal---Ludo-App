package com.chaupal.platform.ratelimit;

import java.time.Clock;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Counts events per key in fixed time windows and refuses a key after {@code limit} events in the
 * current window. Entries from past windows are dropped as windows roll over, so memory stays
 * bounded by the keys active in one window.
 */
public final class WindowLimiter<K> {

  private record Window(long index, int count) {}

  private final int limit;
  private final long windowMillis;
  private final Clock clock;
  private final Map<K, Window> windows = new ConcurrentHashMap<>();
  private volatile long lastPurgedIndex = -1;

  public WindowLimiter(int limit, Duration window, Clock clock) {
    if (limit < 1 || window.isZero() || window.isNegative()) {
      throw new IllegalArgumentException("limit >= 1 and a positive window are required");
    }
    this.limit = limit;
    this.windowMillis = window.toMillis();
    this.clock = clock;
  }

  /** Records an event for {@code key}; false if the key already used its quota this window. */
  public boolean tryAcquire(K key) {
    long index = currentIndex();
    purgeOldWindows(index);
    Window updated =
        windows.compute(
            key,
            (k, w) ->
                w == null || w.index() != index
                    ? new Window(index, 1)
                    : new Window(index, w.count() + 1));
    return updated.count() <= limit;
  }

  /** Whether {@code key} is over its quota now, without recording an event. */
  public boolean isBlocked(K key) {
    Window window = windows.get(key);
    return window != null && window.index() == currentIndex() && window.count() >= limit;
  }

  int trackedKeys() {
    return windows.size();
  }

  private long currentIndex() {
    return clock.millis() / windowMillis;
  }

  private void purgeOldWindows(long index) {
    if (index != lastPurgedIndex) {
      lastPurgedIndex = index;
      windows.values().removeIf(w -> w.index() < index);
    }
  }
}
