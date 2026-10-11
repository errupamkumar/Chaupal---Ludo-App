package com.chaupal.economy.rewards;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/** Live-ops can retune rewards, but never to an invalid table (FR-10, FR-23). */
@Tag("FR-10")
class RewardSettingsTest {

  private static RewardSettings with(List<Integer> daily) {
    return new RewardSettings(50, 20, 10, 30, 10, daily, ZoneId.of("Asia/Kolkata"));
  }

  @Test
  void needsSevenPositiveDailyAmounts() {
    assertThatThrownBy(() -> with(List.of(10, 20))).isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> with(List.of(10, 20, 30, 40, 50, 60, 0)))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void clampsTheStreakDayToTheWeek() {
    RewardSettings settings = with(List.of(1, 2, 3, 4, 5, 6, 7));
    assertThat(settings.dailyFor(0)).isEqualTo(1);
    assertThat(settings.dailyFor(7)).isEqualTo(7);
    assertThat(settings.dailyFor(9)).isEqualTo(7);
  }
}
