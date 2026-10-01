package com.chaupal.match.live;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.chaupal.identity.PlayerId;
import com.chaupal.match.live.ProtocolException.Code;
import com.chaupal.rules.ludo.LudoRules;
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

  private static final JsonMapper JSON = JsonMapper.builder().build();
  private static final PlayerId ALICE = new PlayerId(UUID.randomUUID());
  private static final PlayerId BOB = new PlayerId(UUID.randomUUID());
  private static final PlayerId CAROL = new PlayerId(UUID.randomUUID());
  private static final JsonNode ROLL = JSON.valueToTree(Map.of("type", "roll"));

  private static LiveMatch<?, ?, ?, ?, ?> newMatch() {
    JsonNode config =
        JSON.valueToTree(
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
                "firstFinisher"));
    return LiveMatch.create(UUID.randomUUID(), "123456", new LudoRules(), config, JSON);
  }

  private static Code codeOf(Runnable action) {
    try {
      action.run();
    } catch (ProtocolException e) {
      return e.code();
    }
    throw new AssertionError("expected a ProtocolException");
  }

  @Test
  void seatsPlayersIdempotentlyAndStartsWhenFull() {
    LiveMatch<?, ?, ?, ?, ?> match = newMatch();
    assertThat(match.join(ALICE)).isZero();
    assertThat(match.join(ALICE)).isZero();
    assertThat(match.isStarted()).isFalse();
    assertThat(match.join(BOB)).isEqualTo(1);
    assertThat(match.isStarted()).isTrue();
    assertThat(match.seq()).isEqualTo(1);
    assertThat(codeOf(() -> match.join(CAROL))).isEqualTo(Code.ROOM_FULL);
  }

  @Test
  void hidesStateUntilTheMatchStartsAndRejectsEarlyMoves() {
    LiveMatch<?, ?, ?, ?, ?> match = newMatch();
    match.join(ALICE);
    ObjectNode waiting = match.viewFor(0, List.of(), JSON);
    assertThat(waiting.has("state")).isFalse();
    assertThat(waiting.path("players").asInt()).isEqualTo(1);
    assertThat(waiting.path("capacity").asInt()).isEqualTo(2);
    assertThat(codeOf(() -> match.move(ALICE, ROLL, 0, JSON))).isEqualTo(Code.NOT_STARTED);
    assertThat(match.ranking(JSON)).isEmpty();
    assertThat(match.isOver()).isFalse();
  }

  @Test
  void rejectsStrangersUnreadableAndOutOfTurnMoves() {
    LiveMatch<?, ?, ?, ?, ?> match = newMatch();
    match.join(ALICE);
    match.join(BOB);
    assertThat(codeOf(() -> match.move(CAROL, ROLL, 1, JSON))).isEqualTo(Code.NOT_IN_MATCH);
    assertThat(codeOf(() -> match.move(ALICE, JSON.valueToTree(Map.of("type", "fly")), 1, JSON)))
        .isEqualTo(Code.BAD_REQUEST);
    assertThat(codeOf(() -> match.move(BOB, ROLL, 1, JSON))).isEqualTo(Code.ILLEGAL_MOVE);
    assertThat(codeOf(() -> match.move(ALICE, ROLL, 7, JSON))).isEqualTo(Code.STALE_SEQ);

    assertThat(match.move(ALICE, ROLL, 1, JSON)).isNotEmpty();
    assertThat(match.seq()).isEqualTo(2);
  }

  @Test
  void viewHidesTheSeedAndListsOnlyTheViewersLegalMoves() {
    LiveMatch<?, ?, ?, ?, ?> match = newMatch();
    match.join(ALICE);
    match.join(BOB);
    ObjectNode alice = match.viewFor(0, List.of(), JSON);
    ObjectNode bob = match.viewFor(1, List.of(), JSON);

    assertThat(alice.path("state").has("rng")).isFalse();
    assertThat(alice.path("legal").get(0).path("type").asString()).isEqualTo("roll");
    assertThat(bob.path("legal")).isEmpty();
    assertThat(match.seed()).matches("[0-9a-f]{64}");
    assertThat(match.configJson(JSON)).contains("\"players\":2");
    assertThat(match.movesJson(JSON)).isEqualTo("[]");
  }

  @Test
  void rejectsInvalidHouseRules() {
    assertThatThrownBy(
            () ->
                LiveMatch.create(
                    UUID.randomUUID(),
                    "1",
                    new LudoRules(),
                    JSON.valueToTree(Map.of("players", 7)),
                    JSON))
        .isInstanceOfSatisfying(
            ProtocolException.class, e -> assertThat(e.code()).isEqualTo(Code.INVALID_CONFIG));
  }
}
