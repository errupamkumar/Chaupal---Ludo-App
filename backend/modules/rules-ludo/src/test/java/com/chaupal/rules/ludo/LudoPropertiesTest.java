package com.chaupal.rules.ludo;

import static com.chaupal.rules.ludo.LudoFixtures.RULES;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.chaupal.rules.IllegalMoveException;
import com.chaupal.rules.Rng;
import com.chaupal.rules.ludo.LudoConfig.EndCondition;
import com.chaupal.rules.ludo.LudoState.Phase;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.Combinators;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;
import net.jqwik.api.constraints.IntRange;
import net.jqwik.api.constraints.Size;
import org.junit.jupiter.api.Tag;

/** Invariants over random legal games (FR-03, CR-8). */
@Tag("FR-03")
class LudoPropertiesTest {

  private static final int MAX_PLIES = 20_000;

  record Game(LudoState finalState, List<LudoMove> moves, List<LudoState> states) {}

  static Game playOut(LudoConfig config, String seed, String policySeed) {
    LudoState state = RULES.initialState(config, seed);
    Rng policy = Rng.of(policySeed);
    List<LudoMove> moves = new ArrayList<>();
    List<LudoState> states = new ArrayList<>(List.of(state));
    while (!RULES.isTerminal(state) && moves.size() < MAX_PLIES) {
      List<LudoMove> legal = RULES.legalMoves(state, state.current());
      Rng.Draw pick = policy.uniform(legal.size());
      policy = pick.next();
      LudoMove move = legal.get((int) pick.value());
      state = RULES.apply(state, move).state();
      moves.add(move);
      states.add(state);
    }
    return new Game(state, moves, states);
  }

  @Provide
  Arbitrary<LudoConfig> configs() {
    Arbitrary<List<Integer>> entryRolls =
        Arbitraries.integers().between(1, 6).set().ofMinSize(1).ofMaxSize(3).map(List::copyOf);
    Arbitrary<List<Integer>> safeSquares =
        Arbitraries.integers().between(0, 51).set().ofMaxSize(8).map(List::copyOf);
    return Combinators.combine(
            Arbitraries.integers().between(2, 4),
            Arbitraries.integers().between(1, 4),
            entryRolls,
            Arbitraries.integers().between(0, 3),
            Arbitraries.of(true, false).list().ofSize(4),
            safeSquares,
            Arbitraries.of(EndCondition.class))
        .filter(
            (players, tokens, entry, forfeit, flags, safe, end) ->
                !(forfeit == 1 && entry.stream().allMatch(roll -> roll == 6)))
        .as(
            (players, tokens, entry, forfeit, flags, safe, end) ->
                new LudoConfig(
                    flags.get(3) ? 4 : players,
                    tokens,
                    entry,
                    flags.get(0),
                    forfeit,
                    flags.get(1),
                    flags.get(2),
                    safe,
                    end,
                    flags.get(3)));
  }

  @Provide
  Arbitrary<String> seeds() {
    return Arbitraries.bytes().array(byte[].class).ofSize(32).map(HexFormat.of()::formatHex);
  }

  @Property(tries = 100)
  void everyGameEndsWithValidStatesAndACompleteRanking(
      @ForAll("configs") LudoConfig config,
      @ForAll("seeds") String seed,
      @ForAll("seeds") String policySeed) {
    Game game = playOut(config, seed, policySeed);

    assertThat(RULES.isTerminal(game.finalState())).isTrue();
    game.states().forEach(state -> assertValid(state, config));
    assertThat(RULES.result(game.finalState()).ranking())
        .containsExactlyInAnyOrderElementsOf(
            java.util.stream.IntStream.range(0, config.players()).boxed().toList());
  }

  @Property(tries = 40)
  void replayingTheMovesReproducesTheGame(
      @ForAll("configs") LudoConfig config,
      @ForAll("seeds") String seed,
      @ForAll("seeds") String policySeed) {
    Game game = playOut(config, seed, policySeed);
    LudoState replay = RULES.initialState(config, seed);
    for (LudoMove move : game.moves()) {
      replay = RULES.apply(replay, move).state();
    }
    assertThat(replay).isEqualTo(game.finalState());
  }

  @Property(tries = 30)
  void onlyTheCurrentPlayerMayAct(@ForAll("seeds") String seed, @ForAll("seeds") String policy) {
    Game game = playOut(LudoFixtures.preset("classic"), seed, policy);
    for (LudoState state : game.states()) {
      for (int player = 0; player < state.tokens().size(); player++) {
        if (player != state.current()) {
          assertThat(RULES.legalMoves(state, player)).isEmpty();
        }
      }
    }
  }

  @Property(tries = 30)
  void partnersNeverCaptureEachOtherAndTheWinningPairRanksFirst(
      @ForAll("seeds") String seed, @ForAll("seeds") String policySeed) {
    LudoConfig team = LudoFixtures.preset("team");
    LudoState state = RULES.initialState(team, seed);
    Rng policy = Rng.of(policySeed);
    while (!RULES.isTerminal(state)) {
      List<LudoMove> legal = RULES.legalMoves(state, state.current());
      Rng.Draw pick = policy.uniform(legal.size());
      policy = pick.next();
      var applied = RULES.apply(state, legal.get((int) pick.value()));
      for (LudoEvent event : applied.events()) {
        if (event instanceof LudoEvent.Captured captured) {
          assertThat(team.partnerOf(captured.by())).isNotEqualTo(captured.player());
        }
      }
      state = applied.state();
    }
    List<Integer> ranking = RULES.result(state).ranking();
    assertThat(team.partnerOf(ranking.get(0))).isEqualTo(ranking.get(1));
    assertThat(state.finished()).contains(ranking.get(0), ranking.get(1));
  }

  @Property(tries = 50)
  void movesOutsideLegalMovesAreRejected(
      @ForAll("seeds") String seed, @ForAll @IntRange(min = -2, max = 6) int token) {
    LudoState state = RULES.initialState(LudoFixtures.preset("quick"), seed);
    assertThatThrownBy(() -> RULES.apply(state, new LudoMove.MoveToken(token)))
        .isInstanceOf(IllegalMoveException.class);
  }

  @Property(tries = 20)
  void resultIsOnlyAvailableWhenTheGameIsOver(@ForAll("seeds") @Size(1) String seed) {
    LudoState state = RULES.initialState(LudoFixtures.preset("quick"), seed);
    assertThatThrownBy(() -> RULES.result(state)).isInstanceOf(IllegalStateException.class);
  }

  private static void assertValid(LudoState state, LudoConfig config) {
    assertThat(state.tokens()).hasSize(config.players());
    for (List<Integer> row : state.tokens()) {
      assertThat(row).hasSize(config.tokensPerPlayer());
      assertThat(row).allSatisfy(position -> assertThat(position).isBetween(-1, 56));
    }
    if (state.phase() != Phase.OVER) {
      assertThat(state.finished()).doesNotContain(state.current());
    }
    if (state.phase() == Phase.MOVE) {
      assertThat(state.dice()).isNotNull();
      assertThat(RULES.legalMoves(state, state.current())).isNotEmpty();
    }
    assertThat(Set.copyOf(state.finished())).hasSameSizeAs(state.finished());
  }
}
