package com.chaupal.economy.rewards;

import java.time.ZoneId;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Reward tables ({@code chaupal.economy.*}); live-ops tunes them without code changes (FR-23).
 * Every amount is minted by the game: rewards never come from other players (CR-3).
 *
 * @param winCoins coins for winning an online match (both partners in Team Up)
 * @param secondCoins coins for second place in a match of three or more
 * @param finishCoins coins for every other completed match
 * @param winXp XP for a win
 * @param finishXp XP for any other completed match
 * @param dailyCoins coins for day 1..7 of a daily-reward streak
 * @param zone the time zone that decides when a new day (and daily reward) starts
 */
@ConfigurationProperties("chaupal.economy")
public record RewardSettings(
    @DefaultValue("50") int winCoins,
    @DefaultValue("20") int secondCoins,
    @DefaultValue("10") int finishCoins,
    @DefaultValue("30") int winXp,
    @DefaultValue("10") int finishXp,
    @DefaultValue({"50", "75", "100", "125", "150", "175", "250"}) List<Integer> dailyCoins,
    @DefaultValue("Asia/Kolkata") ZoneId zone) {

  public RewardSettings {
    if (dailyCoins.size() != 7 || dailyCoins.stream().anyMatch(c -> c <= 0)) {
      throw new IllegalArgumentException("dailyCoins needs 7 positive amounts");
    }
    dailyCoins = List.copyOf(dailyCoins);
  }

  /** Coins for the given day of a streak (1..7). */
  public int dailyFor(int streak) {
    return dailyCoins.get(Math.min(Math.max(streak, 1), 7) - 1);
  }
}
