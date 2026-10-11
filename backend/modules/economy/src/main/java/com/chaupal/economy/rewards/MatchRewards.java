package com.chaupal.economy.rewards;

import com.chaupal.economy.Currency;
import com.chaupal.economy.ledger.Ledger;
import com.chaupal.identity.PlayerId;
import com.chaupal.match.MatchFinished;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Clock;
import java.util.List;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Rewards people for every completed online match (FR-10): coins and XP minted by the game, more
 * for the winner (both partners in Team Up). Abandoned matches and computer seats earn nothing, and
 * nothing is ever taken from another player (CR-1..CR-3). Delivery is at-least-once through the
 * outbox; idempotency keys make a repeated event harmless.
 */
@Component
class MatchRewards {

  private final Ledger ledger;
  private final RewardSettings settings;
  private final JsonMapper json;
  private final Clock clock;
  private final MeterRegistry meters;

  MatchRewards(
      Ledger ledger, RewardSettings settings, JsonMapper json, Clock clock, MeterRegistry meters) {
    this.ledger = ledger;
    this.settings = settings;
    this.json = json;
    this.clock = clock;
    this.meters = meters;
  }

  @ApplicationModuleListener
  void on(MatchFinished finished) {
    grantFor(finished);
  }

  /** The reward rules, applied synchronously (the listener above runs them after the commit). */
  void grantFor(MatchFinished finished) {
    if (!"COMPLETED".equals(finished.outcome())) {
      return;
    }
    List<Integer> ranking = finished.ranking();
    int winners = teamPlay(finished) ? 2 : 1;
    for (int place = 0; place < ranking.size(); place++) {
      int seat = ranking.get(place);
      if (!finished.isHuman(seat)) {
        continue;
      }
      boolean won = place < winners;
      long coins =
          won
              ? settings.winCoins()
              : place == winners && ranking.size() > 2
                  ? settings.secondCoins()
                  : settings.finishCoins();
      long xp = won ? settings.winXp() : settings.finishXp();
      PlayerId player = PlayerId.parse(finished.players().get(seat));
      String reference = "match:" + finished.matchId();
      String key = reference + ":" + seat;
      grant(player, Currency.COINS, coins, reference, key + ":coins");
      grant(player, Currency.XP, xp, reference, key + ":xp");
    }
  }

  private void grant(PlayerId player, Currency currency, long amount, String ref, String key) {
    if (ledger.mint(player, currency, amount, "MATCH_REWARD", ref, key, clock.instant())) {
      meters
          .counter("chaupal.economy.minted", "currency", currency.name(), "reason", "match")
          .increment((double) amount);
    }
  }

  private boolean teamPlay(MatchFinished finished) {
    JsonNode config = json.readTree(finished.config());
    return config.path("teams").asBoolean(false);
  }
}
