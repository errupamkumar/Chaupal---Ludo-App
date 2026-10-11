package com.chaupal.leaderboard.weekly;

import com.chaupal.identity.PlayerId;
import com.chaupal.match.MatchFinished;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.IsoFields;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ZSetOperations.TypedTuple;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

/**
 * Weekly wins of online matches (FR-14), kept in a Redis sorted set per India week. Each finished
 * match is counted once (a guard key absorbs repeated outbox deliveries); computer seats and
 * abandoned matches count for nothing. Old weeks expire on their own.
 */
@Service
public class WeeklyBoard {

  /** One row of a board. */
  public record Entry(int rank, UUID player, long wins) {}

  static final Duration KEEP_WEEKS_FOR = Duration.ofDays(15);

  private final StringRedisTemplate redis;
  private final JsonMapper json;
  private final Clock clock;
  private final ZoneId zone;

  WeeklyBoard(
      StringRedisTemplate redis,
      JsonMapper json,
      Clock clock,
      @Value("${chaupal.leaderboard.zone:Asia/Kolkata}") ZoneId zone) {
    this.redis = redis;
    this.json = json;
    this.clock = clock;
    this.zone = zone;
  }

  @ApplicationModuleListener
  void on(MatchFinished finished) {
    count(finished);
  }

  /** Adds one win for each winner of a completed match, once per match. */
  public void count(MatchFinished finished) {
    if (!"COMPLETED".equals(finished.outcome()) || finished.ranking().isEmpty()) {
      return;
    }
    String guard = "lb:counted:" + finished.matchId();
    Boolean first = redis.opsForValue().setIfAbsent(guard, "1", KEEP_WEEKS_FOR);
    if (!Boolean.TRUE.equals(first)) {
      return;
    }
    String key = weekKey(LocalDate.ofInstant(finished.finishedAt(), zone));
    int winners = json.readTree(finished.config()).path("teams").asBoolean(false) ? 2 : 1;
    for (int place = 0; place < Math.min(winners, finished.ranking().size()); place++) {
      int seat = finished.ranking().get(place);
      if (finished.isHuman(seat)) {
        redis.opsForZSet().incrementScore(key, finished.players().get(seat), 1);
      }
    }
    redis.expire(key, KEEP_WEEKS_FOR);
  }

  /** This week's top players, best first (ties share the order Redis gives). */
  public List<Entry> top(int limit) {
    Set<TypedTuple<String>> rows =
        Objects.requireNonNullElse(
            redis.opsForZSet().reverseRangeWithScores(currentWeek(), 0, limit - 1L), Set.of());
    List<Entry> entries = new ArrayList<>();
    int rank = 1;
    for (TypedTuple<String> row : rows) {
      // Members and scores of a sorted set are never null.
      String player = Objects.requireNonNull(row.getValue());
      double score = Objects.requireNonNull(row.getScore());
      entries.add(new Entry(rank++, UUID.fromString(player), (long) score));
    }
    return entries;
  }

  /** The player's place this week, or null if they have no win yet. */
  public @Nullable Entry rankOf(PlayerId player) {
    String key = currentWeek();
    Long index = redis.opsForZSet().reverseRank(key, player.toString());
    if (index == null) {
      return null;
    }
    double score = Objects.requireNonNull(redis.opsForZSet().score(key, player.toString()));
    return new Entry(index.intValue() + 1, player.value(), (long) score);
  }

  /** The current week's label, e.g. {@code 2026-W41}. */
  public String currentWeekLabel() {
    return label(LocalDate.ofInstant(clock.instant(), zone));
  }

  private String currentWeek() {
    return weekKey(LocalDate.ofInstant(clock.instant(), zone));
  }

  private static String weekKey(LocalDate day) {
    return "lb:wins:" + label(day);
  }

  private static String label(LocalDate day) {
    return "%d-W%02d"
        .formatted(day.get(IsoFields.WEEK_BASED_YEAR), day.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR));
  }
}
