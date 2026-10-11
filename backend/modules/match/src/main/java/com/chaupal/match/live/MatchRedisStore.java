package com.chaupal.match.live;

import java.security.SecureRandom;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Component;

/**
 * Redis keys of live matches (ADR-0008). Every key has a TTL so abandoned rooms and matches expire.
 *
 * <ul>
 *   <li>{@code room:{code}} → match id, reserved with SET NX so codes are unique across nodes
 *   <li>{@code match:{id}:snapshot} → full match snapshot, written after every turn
 * </ul>
 */
@Component
class MatchRedisStore {

  static final Duration ROOM_TTL = Duration.ofMinutes(30);
  static final Duration SNAPSHOT_TTL = Duration.ofHours(2);
  private static final int MAX_CODE_ATTEMPTS = 20;
  private static final SecureRandom RANDOM = new SecureRandom();

  private static final RedisScript<Long> RELEASE_IF_OWNER =
      RedisScript.of(
          "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1])"
              + " else return 0 end",
          Long.class);

  private final StringRedisTemplate redis;

  MatchRedisStore(StringRedisTemplate redis) {
    this.redis = redis;
  }

  /** Reserves a fresh 6-digit room code for the match. */
  String reserveRoomCode(UUID matchId) {
    for (int attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
      String code = String.format("%06d", RANDOM.nextInt(1_000_000));
      Boolean reserved =
          redis.opsForValue().setIfAbsent(roomKey(code), matchId.toString(), ROOM_TTL);
      if (Boolean.TRUE.equals(reserved)) {
        return code;
      }
    }
    throw new IllegalStateException("could not reserve a unique room code");
  }

  /**
   * Frees a room code only if it still belongs to this match: a code that expired and was given to
   * a new room must not be deleted by the old match (review finding M1).
   */
  void releaseRoomCode(String code, UUID matchId) {
    redis.execute(RELEASE_IF_OWNER, List.of(roomKey(code)), matchId.toString());
  }

  void saveSnapshot(UUID matchId, String snapshotJson) {
    redis.opsForValue().set(snapshotKey(matchId), snapshotJson, SNAPSHOT_TTL);
  }

  void deleteSnapshot(UUID matchId) {
    redis.delete(snapshotKey(matchId));
  }

  /** Every stored snapshot, for restoring running matches after a restart. */
  List<String> loadSnapshots() {
    List<String> keys = new ArrayList<>();
    ScanOptions options = ScanOptions.scanOptions().match("match:*:snapshot").count(500).build();
    try (Cursor<String> cursor = redis.scan(options)) {
      cursor.forEachRemaining(keys::add);
    }
    if (keys.isEmpty()) {
      return List.of();
    }
    List<String> values = redis.opsForValue().multiGet(keys);
    return values == null ? List.of() : values.stream().filter(Objects::nonNull).toList();
  }

  private static String snapshotKey(UUID matchId) {
    return "match:" + matchId + ":snapshot";
  }

  private static String roomKey(String code) {
    return "room:" + code;
  }
}
