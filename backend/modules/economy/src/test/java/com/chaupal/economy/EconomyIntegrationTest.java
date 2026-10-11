package com.chaupal.economy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.chaupal.economy.ledger.Ledger;
import com.chaupal.economy.rewards.DailyRewards;
import com.chaupal.identity.PlayerId;
import com.chaupal.platform.testing.PostgresContainer;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

/** The ledger, daily rewards and the wallet API against PostgreSQL (FR-10, CR-1..CR-5). */
@SpringBootTest(properties = "chaupal.roles=api")
@AutoConfigureMockMvc
@Import({PostgresContainer.class, EconomyIntegrationTest.Clocks.class})
@Tag("FR-10")
@Tag("CR-3")
class EconomyIntegrationTest {

  /** A clock the tests move, starting at noon India time. */
  static final class MovableClock extends Clock {
    private Instant now = Instant.parse("2026-10-11T06:30:00Z");

    void advance(Duration duration) {
      now = now.plus(duration);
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

  @TestConfiguration
  static class Clocks {
    @Bean
    @Primary
    MovableClock movableClock() {
      return new MovableClock();
    }
  }

  @DynamicPropertySource
  static void secret(DynamicPropertyRegistry registry) {
    byte[] key = new byte[48];
    new SecureRandom().nextBytes(key);
    registry.add("chaupal.identity.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
  }

  @Autowired private Ledger ledger;
  @Autowired private DailyRewards daily;
  @Autowired private MovableClock clock;
  @Autowired private MockMvc mvc;

  private static PlayerId newPlayer() {
    return new PlayerId(UUID.randomUUID());
  }

  @Test
  void mintsEachGrantExactlyOnceAndKeepsTheLedgerBalanced() {
    PlayerId player = newPlayer();
    Instant now = clock.instant();
    assertThat(ledger.mint(player, Currency.COINS, 50, "TEST", "ref", "key-" + player, now))
        .isTrue();
    assertThat(ledger.mint(player, Currency.COINS, 50, "TEST", "ref", "key-" + player, now))
        .isFalse();
    ledger.mint(player, Currency.XP, 30, "TEST", "ref", "xp-" + player, now);
    assertThat(ledger.wallet(player)).isEqualTo(new Wallet(50, 30));
    assertThat(ledger.balanced()).isTrue();
    assertThat(ledger.wallet(newPlayer())).isEqualTo(new Wallet(0, 0));
  }

  @Test
  void neverMintsZeroOrNegativeAmounts() {
    PlayerId player = newPlayer();
    assertThatThrownBy(
            () -> ledger.mint(player, Currency.COINS, 0, "TEST", "r", "zero", clock.instant()))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(
            () -> ledger.mint(player, Currency.COINS, -5, "TEST", "r", "neg", clock.instant()))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void dailyRewardGrowsWithTheStreakAndResetsAfterAGap() {
    PlayerId player = newPlayer();
    DailyRewards.Claim first = daily.claim(player);
    assertThat(first.granted()).isTrue();
    assertThat(first.streak()).isEqualTo(1);
    assertThat(first.coins()).isEqualTo(50);
    assertThat(daily.claim(player).granted()).isFalse(); // once per day
    assertThat(daily.status(player).claimedToday()).isTrue();

    clock.advance(Duration.ofDays(1));
    assertThat(daily.status(player).coinsToday()).isEqualTo(75);
    assertThat(daily.claim(player).streak()).isEqualTo(2);

    clock.advance(Duration.ofDays(2)); // missed a day
    DailyRewards.Claim afterGap = daily.claim(player);
    assertThat(afterGap.streak()).isEqualTo(1);
    assertThat(ledger.wallet(player).coins()).isEqualTo(50 + 75 + 50);
  }

  @Test
  void aFullWeekEndsTheStreakWithTheBiggestRewardThenStartsAgain() {
    PlayerId player = newPlayer();
    long total = 0;
    for (int day = 1; day <= 7; day++) {
      DailyRewards.Claim claim = daily.claim(player);
      assertThat(claim.streak()).isEqualTo(day);
      total += claim.coins();
      clock.advance(Duration.ofDays(1));
    }
    assertThat(daily.status(player).nextStreak()).isEqualTo(1);
    assertThat(daily.claim(player).streak()).isEqualTo(1);
    assertThat(total).isEqualTo(50 + 75 + 100 + 125 + 150 + 175 + 250);
  }

  @Test
  void theWalletApiShowsBalancesAndClaimsTheDailyRewardOnce() throws Exception {
    PlayerId player = newPlayer();
    var auth = jwt().jwt(j -> j.subject(player.toString()));
    mvc.perform(get("/api/v1/wallet").with(auth))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.coins").value(0))
        .andExpect(jsonPath("$.dailyClaimed").value(false))
        .andExpect(jsonPath("$.dailyCoins").value(50));
    mvc.perform(post("/api/v1/rewards/daily").with(auth))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.granted").value(true))
        .andExpect(jsonPath("$.balance").value(50));
    mvc.perform(post("/api/v1/rewards/daily").with(auth))
        .andExpect(jsonPath("$.granted").value(false))
        .andExpect(jsonPath("$.balance").value(50));
  }

  @Test
  void theWalletNeedsASignedInPlayer() throws Exception {
    mvc.perform(get("/api/v1/wallet")).andExpect(status().isUnauthorized());
    mvc.perform(post("/api/v1/rewards/daily")).andExpect(status().isUnauthorized());
  }
}
