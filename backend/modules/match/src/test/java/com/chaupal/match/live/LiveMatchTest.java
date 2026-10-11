package com.chaupal.match.live;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.chaupal.identity.PlayerId;
import com.chaupal.match.live.ProtocolException.Code;
import com.chaupal.rules.ludo.LudoRules;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

@Tag("FR-07")
@Tag("CR-8")
class LiveMatchTest {

  static final JsonMapper JSON = JsonMapper.builder().build();
  static final PlayerId ALICE = new PlayerId(UUID.randomUUID());
  static final PlayerId BOB = new PlayerId(UUID.randomUUID());
  static final PlayerId CAROL = new PlayerId(UUID.randomUUID());
  static final JsonNode ROLL = JSON.valueToTree(Map.of("type", "roll"));
  static final Instant T0 = Instant.parse("2026-10-01T10:00:00Z");

  static JsonNode oneTokenDuel() {
    return JSON.valueToTree(
        Map.of(
            "players",
            2,
            "tokensPerPlayer",
            1,
            "entryRolls",
            List.of(6),
            "extraTurnOnSix",
            true,
            "forfeitAfterConsecutiveSixes",
            3,
            "extraTurnOnCapture",
            true,
            "extraTurnOnHome",
            true,
            "safeSquares",
            List.of(),
            "endCondition",
            "firstFinisher",
            "teams",
            false));
  }

  static LiveMatch<?, ?, ?, ?, ?> newMatch() {
    return LiveMatch.create(UUID.randomUUID(), "123456", new LudoRules(), oneTokenDuel(), JSON, T0);
  }

  static LiveMatch<?, ?, ?, ?, ?> started() {
    LiveMatch<?, ?, ?, ?, ?> match = newMatch();
    match.join(ALICE, T0);
    match.join(BOB, T0);
    return match;
  }

  static Code codeOf(Runnable action) {
    try {
      action.run();
    } catch (ProtocolException e) {
      return e.code();
    }
    throw new AssertionError("expected a ProtocolException");
  }

  /** Plays a match to its end with automatic moves (always the first legal move). */
  static <C, S, M, E, R> void playToTheEnd(LiveMatch<C, S, M, E, R> match) {
    for (int i = 0; i < 5_000 && !match.isOver(); i++) {
      match.commit(match.prepareAutomaticMove(), T0);
    }
  }

  @Test
  void seatsPlayersIdempotentlyAndStartsWhenFull() {
    LiveMatch<?, ?, ?, ?, ?> match = newMatch();
    assertThat(match.join(ALICE, T0)).isZero();
    assertThat(match.join(ALICE, T0)).isZero();
    assertThat(match.isStarted()).isFalse();
    assertThat(match.join(BOB, T0)).isEqualTo(1);
    assertThat(match.isStarted()).isTrue();
    assertThat(match.seq()).isEqualTo(1);
    assertThat(codeOf(() -> match.join(CAROL, T0))).isEqualTo(Code.ROOM_FULL);
  }

  @Test
  void hidesStateUntilTheMatchStartsAndRejectsEarlyMoves() {
    LiveMatch<?, ?, ?, ?, ?> match = newMatch();
    match.join(ALICE, T0);
    ObjectNode waiting = match.viewFor(0, List.of(), JSON);
    assertThat(waiting.has("state")).isFalse();
    assertThat(waiting.path("capacity").asInt()).isEqualTo(2);
    assertThat(codeOf(() -> match.prepareMove(ALICE, ROLL, 0, JSON))).isEqualTo(Code.NOT_STARTED);
    assertThat(match.ranking(JSON)).isEmpty();
    assertThat(match.waitingSince(T0.plusSeconds(60), Duration.ofSeconds(30))).isTrue();
    assertThat(match.waitingSince(T0, Duration.ofSeconds(30))).isFalse();
  }

  @Test
  void rejectsStrangersUnreadableStaleAndOutOfTurnMoves() {
    LiveMatch<?, ?, ?, ?, ?> match = started();
    assertThat(codeOf(() -> match.prepareMove(CAROL, ROLL, 1, JSON))).isEqualTo(Code.NOT_IN_MATCH);
    assertThat(
            codeOf(
                () -> match.prepareMove(ALICE, JSON.valueToTree(Map.of("type", "fly")), 1, JSON)))
        .isEqualTo(Code.BAD_REQUEST);
    assertThat(codeOf(() -> match.prepareMove(BOB, ROLL, 1, JSON))).isEqualTo(Code.ILLEGAL_MOVE);
    assertThat(codeOf(() -> match.prepareMove(ALICE, ROLL, 7, JSON))).isEqualTo(Code.STALE_SEQ);
  }

  @Test
  void preparingAMoveChangesNothingUntilItIsCommitted() {
    checkTwoPhaseMove(started());
  }

  private static <C, S, M, E, R> void checkTwoPhaseMove(LiveMatch<C, S, M, E, R> match) {
    LiveMatch<C, S, M, E, R>.Pending pending = match.prepareMove(ALICE, ROLL, 1, JSON);
    assertThat(match.seq()).isEqualTo(1);
    assertThat(match.snapshotJson(pending, JSON)).contains("\"seq\":2").contains("roll");

    match.commit(pending, T0);
    assertThat(match.seq()).isEqualTo(2);
    assertThat(pending.events()).isNotEmpty();
    assertThat(pending.automatic()).isFalse();
  }

  @Test
  void turnTimerExpiresAndTheServerPlaysAFirstLegalMove() {
    checkTurnTimer(started());
  }

  private static <C, S, M, E, R> void checkTurnTimer(LiveMatch<C, S, M, E, R> match) {
    Duration timeout = Duration.ofSeconds(30);
    Duration dropped = Duration.ofSeconds(10);
    assertThat(match.turnExpired(T0.plusSeconds(29), timeout, dropped)).isFalse();
    assertThat(match.turnExpired(T0.plusSeconds(30), timeout, dropped)).isTrue();

    LiveMatch<C, S, M, E, R>.Pending auto = match.prepareAutomaticMove();
    assertThat(auto.automatic()).isTrue();
    match.commit(auto, T0);
    assertThat(match.seq()).isEqualTo(2);
    assertThat(match.idleSince(T0.plusSeconds(600), Duration.ofMinutes(10))).isTrue();
  }

  @Test
  void aPlayerWhoLeftHasTheirTurnPlayedAtOnce() {
    LiveMatch<?, ?, ?, ?, ?> match = started();
    match.leave(ALICE);
    assertThat(match.turnExpired(T0, Duration.ofSeconds(30), Duration.ofSeconds(10))).isTrue();
    assertThat(match.viewFor(1, List.of(), JSON).path("left").get(0).asInt()).isZero();
    assertThat(match.everyoneLeft()).isFalse();
    match.leave(BOB);
    assertThat(match.everyoneLeft()).isTrue();

    match.join(ALICE, T0); // coming back
    assertThat(match.everyoneLeft()).isFalse();
  }

  @Test
  void aDisconnectedPlayerGetsTheShorterTurnLimitUntilTheyReconnect() {
    LiveMatch<?, ?, ?, ?, ?> match = started();
    Duration turn = Duration.ofSeconds(30);
    Duration dropped = Duration.ofSeconds(10);
    match.setConnected(ALICE, false);
    assertThat(match.turnExpired(T0.plusSeconds(10), turn, dropped)).isTrue();
    match.setConnected(ALICE, true);
    assertThat(match.turnExpired(T0.plusSeconds(10), turn, dropped)).isFalse();
    match.setConnected(CAROL, false); // not seated: ignored
    assertThat(match.isSeated(CAROL)).isFalse();
  }

  @Test
  void leavingBeforeTheStartFreesTheSeat() {
    LiveMatch<?, ?, ?, ?, ?> match = newMatch();
    match.join(ALICE, T0);
    match.leave(ALICE);
    assertThat(match.isEmpty()).isTrue();
    assertThat(codeOf(() -> match.leave(BOB))).isEqualTo(Code.NOT_IN_MATCH);
  }

  @Test
  void aFinishedMatchRevealsTheSeedAndRefusesMoves() {
    LiveMatch<?, ?, ?, ?, ?> match = started();
    playToTheEnd(match);

    assertThat(match.isOver()).isTrue();
    assertThat(match.outcome()).isEqualTo(LiveMatch.Outcome.COMPLETED);
    assertThat(match.finishedAt()).isEqualTo(T0);
    ObjectNode view = match.viewFor(0, List.of(), JSON);
    assertThat(view.path("seed").asString()).isEqualTo(match.seed());
    assertThat(view.path("legal")).isEmpty();
    assertThat(match.ranking(JSON)).hasSize(2);
    assertThat(match.turnExpired(T0.plusSeconds(999), Duration.ofSeconds(1), Duration.ofSeconds(1)))
        .isFalse();
    assertThat(codeOf(match::prepareAutomaticMove)).isEqualTo(Code.ILLEGAL_MOVE);
  }

  @Test
  void anAbandonedMatchIsOverWithoutARanking() {
    LiveMatch<?, ?, ?, ?, ?> match = started();
    match.abandon(T0);
    match.abandon(T0.plusSeconds(5)); // idempotent
    assertThat(match.isOver()).isTrue();
    assertThat(match.outcome()).isEqualTo(LiveMatch.Outcome.ABANDONED);
    assertThat(match.finishedAt()).isEqualTo(T0);
    assertThat(match.ranking(JSON)).isEmpty();
  }

  @Test
  void rejectsInvalidHouseRulesWithoutLeakingInternals() {
    assertThatThrownBy(
            () ->
                LiveMatch.create(
                    UUID.randomUUID(),
                    "1",
                    new LudoRules(),
                    JSON.valueToTree(Map.of("players", 7)),
                    JSON,
                    T0))
        .isInstanceOfSatisfying(
            ProtocolException.class,
            e -> {
              assertThat(e.code()).isEqualTo(Code.INVALID_CONFIG);
              assertThat(e.getMessage()).startsWith("invalid house rules");
              assertThat(e.getMessage()).doesNotContain("tools.jackson");
            });
  }
}
