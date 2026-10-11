package com.chaupal.rules.ludo;

import static com.chaupal.rules.ludo.LudoFixtures.RULES;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.chaupal.rules.Rng;
import com.chaupal.rules.ludo.LudoState.Phase;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/** The server's computer player (FR-08: bot fill and takeover for absent players). */
@Tag("FR-08")
class LudoBotTest {

  private static String seed(String text) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }

  private static LudoState withTokens(
      LudoConfig config, List<List<Integer>> tokens, Phase phase, Integer dice) {
    LudoState initial = RULES.initialState(config, seed("bot"));
    return new LudoState(
        config, initial.seats(), tokens, 0, phase, dice, 0, List.of(), initial.rng());
  }

  @Test
  void rollsWhenItIsTimeToRoll() {
    LudoState state = RULES.initialState(LudoFixtures.preset("quick"), seed("roll"));
    assertThat(RULES.botMove(state, 0)).isEqualTo(new LudoMove.Roll());
  }

  @Test
  void refusesToMoveForAPlayerWhoseTurnItIsNot() {
    LudoState state = RULES.initialState(LudoFixtures.preset("quick"), seed("turn"));
    assertThatThrownBy(() -> RULES.botMove(state, 1)).isInstanceOf(IllegalStateException.class);
  }

  @Test
  void prefersACaptureOverPlainProgress() {
    // Red token 0 at 2 can hit yellow at global 5 (seat 2 position 31) with a 3.
    LudoState state =
        withTokens(
            LudoFixtures.preset("quick"), List.of(List.of(2, 20), List.of(31, -1)), Phase.MOVE, 3);
    assertThat(RULES.botMove(state, 0)).isEqualTo(new LudoMove.MoveToken(0));
  }

  @Test
  void prefersBringingATokenHome() {
    LudoState state =
        withTokens(
            LudoFixtures.preset("quick"), List.of(List.of(10, 53), List.of(-1, -1)), Phase.MOVE, 3);
    assertThat(RULES.botMove(state, 0)).isEqualTo(new LudoMove.MoveToken(1));
  }

  @Test
  void neverCountsThePartnerAsAThreat() {
    LudoConfig team = LudoFixtures.preset("team");
    LudoState state =
        withTokens(
            team,
            List.of(
                List.of(4, -1, -1, -1),
                List.of(-1, -1, -1, -1),
                List.of(27, -1, -1, -1),
                List.of(-1, -1, -1, -1)),
            Phase.ROLL,
            null);
    assertThat(LudoBot.threatened(state, 0, 4)).isFalse();
    LudoState opponent =
        withTokens(
            team,
            List.of(
                List.of(4, -1, -1, -1),
                List.of(42, -1, -1, -1),
                List.of(-1, -1, -1, -1),
                List.of(-1, -1, -1, -1)),
            Phase.ROLL,
            null);
    assertThat(LudoBot.threatened(opponent, 0, 4)).isTrue(); // green at global 3, one behind
  }

  @Test
  void alwaysPlaysALegalMoveThroughAWholeTeamGame() {
    LudoState state = RULES.initialState(LudoFixtures.preset("team"), seed("team-game"));
    int plies = 0;
    while (!RULES.isTerminal(state) && plies++ < 20_000) {
      LudoMove move = RULES.botMove(state, state.current());
      assertThat(RULES.legalMoves(state, state.current())).contains(move);
      state = RULES.apply(state, move).state();
    }
    assertThat(RULES.isTerminal(state)).isTrue();
  }

  /** Ludo is mostly luck, so skill shows over many 4-token games: the bot wins far more often. */
  @Test
  void beatsARandomPlayerInMostFourTokenGames() {
    LudoConfig config =
        new LudoConfig(
            2,
            4,
            List.of(6),
            true,
            3,
            true,
            true,
            List.of(0, 8, 13, 21, 26, 34, 39, 47),
            LudoConfig.EndCondition.FIRST_FINISHER,
            false);
    int games = 120;
    int botWins = 0;
    for (int g = 0; g < games; g++) {
      LudoState state = RULES.initialState(config, seed("match-" + g));
      Rng policy = Rng.of(seed("random-" + g));
      int botSeat = g % 2;
      while (!RULES.isTerminal(state)) {
        LudoMove move;
        if (state.current() == botSeat) {
          move = RULES.botMove(state, botSeat);
        } else {
          List<LudoMove> legal = RULES.legalMoves(state, state.current());
          Rng.Draw pick = policy.uniform(legal.size());
          policy = pick.next();
          move = legal.get((int) pick.value());
        }
        state = RULES.apply(state, move).state();
      }
      if (RULES.result(state).ranking().get(0) == botSeat) {
        botWins++;
      }
    }
    assertThat((double) botWins / games).isGreaterThan(0.75);
  }
}
