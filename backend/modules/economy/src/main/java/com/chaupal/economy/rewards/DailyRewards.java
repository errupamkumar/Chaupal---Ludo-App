package com.chaupal.economy.rewards;

import static org.jooq.impl.DSL.field;
import static org.jooq.impl.DSL.name;
import static org.jooq.impl.DSL.table;

import com.chaupal.economy.Currency;
import com.chaupal.economy.ledger.Ledger;
import com.chaupal.identity.PlayerId;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Clock;
import java.time.LocalDate;
import java.util.UUID;
import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.Record;
import org.jooq.Record2;
import org.jooq.Table;
import org.jooq.impl.SQLDataType;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The daily login reward (FR-10): once per day in India time, growing over a 7-day streak and
 * starting again after a missed day or the 7th day. Free for everyone; never bought.
 */
@Service
public class DailyRewards {

  /** The state of today's reward for a player. */
  public record Status(boolean claimedToday, int streak, int coinsToday, int nextStreak) {}

  /** The result of claiming. */
  public record Claim(boolean granted, int streak, int coins) {}

  private static final Table<Record> CLAIMS = table(name("economy", "daily_claims"));
  private static final Field<UUID> PLAYER_ID = field(name("player_id"), SQLDataType.UUID);
  private static final Field<LocalDate> CLAIM_DATE =
      field(name("claim_date"), SQLDataType.LOCALDATE);
  private static final Field<Integer> STREAK = field(name("streak"), SQLDataType.INTEGER);
  private static final Field<Integer> COINS = field(name("coins"), SQLDataType.INTEGER);

  private final DSLContext dsl;
  private final Ledger ledger;
  private final RewardSettings settings;
  private final Clock clock;
  private final MeterRegistry meters;

  DailyRewards(
      DSLContext dsl, Ledger ledger, RewardSettings settings, Clock clock, MeterRegistry meters) {
    this.dsl = dsl;
    this.ledger = ledger;
    this.settings = settings;
    this.clock = clock;
    this.meters = meters;
  }

  public Status status(PlayerId player) {
    LocalDate today = today();
    Record2<Integer, Integer> todays = claimOn(player, today);
    if (todays != null) {
      int streak = todays.value1();
      return new Status(true, streak, todays.value2(), next(streak));
    }
    int streak = streakIfClaimedToday(player, today);
    return new Status(false, streak - 1, settings.dailyFor(streak), streak);
  }

  /** Claims today's reward; claiming again the same day changes nothing. */
  @Transactional
  public Claim claim(PlayerId player) {
    LocalDate today = today();
    int streak = streakIfClaimedToday(player, today);
    int coins = settings.dailyFor(streak);
    int inserted =
        dsl.insertInto(CLAIMS)
            .columns(PLAYER_ID, CLAIM_DATE, STREAK, COINS)
            .values(player.value(), today, streak, coins)
            .onConflictDoNothing()
            .execute();
    if (inserted == 0) {
      // Already claimed today (maybe by a parallel request): report that claim, grant nothing.
      Record2<Integer, Integer> existing =
          dsl.select(STREAK, COINS)
              .from(CLAIMS)
              .where(PLAYER_ID.eq(player.value()).and(CLAIM_DATE.eq(today)))
              .fetchSingle();
      return new Claim(false, existing.value1(), existing.value2());
    }
    String reference = "daily:" + player + ":" + today;
    ledger.mint(
        player, Currency.COINS, coins, "DAILY_REWARD", reference, reference, clock.instant());
    meters
        .counter("chaupal.economy.minted", "currency", "COINS", "reason", "daily")
        .increment(coins);
    return new Claim(true, streak, coins);
  }

  private LocalDate today() {
    return LocalDate.ofInstant(clock.instant(), settings.zone());
  }

  /** The streak day today's claim would be: yesterday's streak + 1, or 1 after a gap or day 7. */
  private int streakIfClaimedToday(PlayerId player, LocalDate today) {
    Record2<Integer, Integer> yesterday = claimOn(player, today.minusDays(1));
    return yesterday == null ? 1 : next(yesterday.value1());
  }

  private static int next(int streak) {
    return streak >= 7 ? 1 : streak + 1;
  }

  private @Nullable Record2<Integer, Integer> claimOn(PlayerId player, LocalDate date) {
    return dsl.select(STREAK, COINS)
        .from(CLAIMS)
        .where(PLAYER_ID.eq(player.value()).and(CLAIM_DATE.eq(date)))
        .fetchOne();
  }
}
