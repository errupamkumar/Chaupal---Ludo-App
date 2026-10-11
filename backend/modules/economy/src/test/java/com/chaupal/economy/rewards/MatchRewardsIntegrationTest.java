package com.chaupal.economy.rewards;

import static org.assertj.core.api.Assertions.assertThat;

import com.chaupal.economy.Wallet;
import com.chaupal.economy.ledger.Ledger;
import com.chaupal.identity.PlayerId;
import com.chaupal.match.MatchFinished;
import com.chaupal.platform.testing.PostgresContainer;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.support.TransactionTemplate;

/** Rewards for online matches are minted by the game, per person, once (FR-10, CR-3). */
@SpringBootTest(properties = "chaupal.roles=api")
@Import(PostgresContainer.class)
@Tag("FR-10")
@Tag("CR-3")
class MatchRewardsIntegrationTest {

  @DynamicPropertySource
  static void secret(DynamicPropertyRegistry registry) {
    byte[] key = new byte[48];
    new SecureRandom().nextBytes(key);
    registry.add("chaupal.identity.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
  }

  @Autowired private MatchRewards rewards;
  @Autowired private Ledger ledger;
  @Autowired private ApplicationEventPublisher events;
  @Autowired private TransactionTemplate transactions;

  private static List<PlayerId> players(int n) {
    return java.util.stream.IntStream.range(0, n)
        .mapToObj(i -> new PlayerId(UUID.randomUUID()))
        .toList();
  }

  private static MatchFinished finished(
      List<PlayerId> players,
      List<Integer> ranking,
      String outcome,
      boolean teams,
      List<Integer> bots) {
    return new MatchFinished(
        UUID.randomUUID(),
        "ludo",
        "0".repeat(64),
        "{\"players\":" + players.size() + ",\"teams\":" + teams + "}",
        "[]",
        players.stream().map(PlayerId::toString).toList(),
        ranking,
        outcome,
        Instant.now(),
        bots);
  }

  @Test
  void aPublishedEventIsRewardedAfterTheTransactionCommits() throws InterruptedException {
    List<PlayerId> two = players(2);
    MatchFinished match = finished(two, List.of(1, 0), "COMPLETED", false, List.of());
    transactions.executeWithoutResult(status -> events.publishEvent(match));
    for (int i = 0; i < 100 && ledger.wallet(two.get(1)).coins() == 0; i++) {
      Thread.sleep(50);
    }
    assertThat(ledger.wallet(two.get(1)).coins()).isEqualTo(50);
  }

  @Test
  void theWinnerEarnsMostAndEveryoneEarnsSomething() {
    List<PlayerId> four = players(4);
    rewards.grantFor(finished(four, List.of(2, 0, 3, 1), "COMPLETED", false, List.of()));
    assertThat(ledger.wallet(four.get(2))).isEqualTo(new Wallet(50, 30));
    assertThat(ledger.wallet(four.get(0))).isEqualTo(new Wallet(20, 10));
    assertThat(ledger.wallet(four.get(3))).isEqualTo(new Wallet(10, 10));
    assertThat(ledger.wallet(four.get(1))).isEqualTo(new Wallet(10, 10));
  }

  @Test
  void bothPartnersWinInTeamUpAndComputersEarnNothing() {
    List<PlayerId> four = players(4);
    rewards.grantFor(finished(four, List.of(1, 3, 0, 2), "COMPLETED", true, List.of(3)));
    assertThat(ledger.wallet(four.get(1)).coins()).isEqualTo(50);
    assertThat(ledger.wallet(four.get(3)).coins()).isZero(); // a computer seat
    assertThat(ledger.wallet(four.get(0)).coins()).isEqualTo(20);
  }

  @Test
  void aRepeatedEventGrantsNothingMoreAndAbandonedMatchesGrantNothing() {
    List<PlayerId> two = players(2);
    MatchFinished match = finished(two, List.of(0, 1), "COMPLETED", false, List.of());
    rewards.grantFor(match);
    rewards.grantFor(match); // at-least-once delivery
    assertThat(ledger.wallet(two.get(0)).coins()).isEqualTo(50);
    assertThat(ledger.wallet(two.get(1)).coins()).isEqualTo(10); // no "second place" for duels

    List<PlayerId> others = players(2);
    rewards.grantFor(finished(others, List.of(), "ABANDONED", false, List.of()));
    assertThat(ledger.wallet(others.get(0))).isEqualTo(new Wallet(0, 0));
    assertThat(ledger.balanced()).isTrue();
  }
}
