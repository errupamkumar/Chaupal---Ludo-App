package com.chaupal.rules.snakes;

import static com.chaupal.rules.snakes.SnakesState.FINISH;
import static com.chaupal.rules.snakes.SnakesState.START;

import com.chaupal.rules.GameRules;
import com.chaupal.rules.IllegalMoveException;
import com.chaupal.rules.Rng;
import com.chaupal.rules.snakes.SnakesConfig.EndCondition;
import com.chaupal.rules.snakes.SnakesConfig.Jump;
import com.chaupal.rules.snakes.SnakesState.Phase;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/**
 * The Snakes & Ladders engine (FR-05). Pure and stateless; §-numbers refer to
 * rules-spec/snakes/RULES.md.
 */
public final class SnakesRules
    implements GameRules<SnakesConfig, SnakesState, SnakesMove, SnakesEvent, SnakesResult> {

  public static final String ID = "snakes";

  private static final int SIX = 6;

  @Override
  public String id() {
    return ID;
  }

  @Override
  public int playerCount(SnakesConfig config) {
    return config.players();
  }

  /** §3 */
  @Override
  public SnakesState initialState(SnakesConfig config, String seed) {
    List<Integer> positions = IntStream.range(0, config.players()).map(i -> START).boxed().toList();
    return new SnakesState(config, positions, 0, Phase.ROLL, List.of(), Rng.of(seed));
  }

  /** §4 */
  @Override
  public List<SnakesMove> legalMoves(SnakesState state, int player) {
    if (state.phase() == Phase.OVER || player != state.current()) {
      return List.of();
    }
    return List.of(new SnakesMove.Roll());
  }

  /** The ladder or snake starting on {@code square}, if any (§5.4). */
  public static Optional<Jump> jumpAt(SnakesConfig config, int square) {
    return Stream.concat(config.ladders().stream(), config.snakes().stream())
        .filter(jump -> jump.from() == square)
        .findFirst();
  }

  /** §5 */
  @Override
  public Applied<SnakesState, SnakesEvent> apply(SnakesState state, SnakesMove move) {
    if (!legalMoves(state, state.current()).contains(move)) {
      throw new IllegalMoveException(
          "illegal move " + move + " for player " + state.current() + " in " + state.phase());
    }
    List<SnakesEvent> events = new ArrayList<>();
    int player = state.current();
    int from = state.positions().get(player);
    Rng.Draw draw = state.rng().rollDie();
    int dice = (int) draw.value();
    events.add(new SnakesEvent.Rolled(player, dice));
    SnakesState rolled = with(state, state.positions(), state.finished(), draw.next());

    int target = from + dice;
    if (target > FINISH) {
      if (state.config().exactFinish()) {
        events.add(new SnakesEvent.NoMove(player));
        return new Applied<>(endTurn(rolled, events), events);
      }
      target = FINISH;
    }
    events.add(new SnakesEvent.Moved(player, from, target));

    target = followJump(state.config(), player, target, events);
    List<Integer> positions = new ArrayList<>(state.positions());
    positions.set(player, target);

    List<Integer> finished = state.finished();
    if (target == FINISH) {
      List<Integer> updated = new ArrayList<>(finished);
      updated.add(player);
      finished = List.copyOf(updated);
      events.add(new SnakesEvent.PlayerFinished(player, finished.size()));
    }
    SnakesState moved = with(rolled, positions, finished, rolled.rng());

    if (isGameOver(moved)) {
      events.add(new SnakesEvent.GameOver(ranking(moved)));
      SnakesState over =
          new SnakesState(
              moved.config(),
              moved.positions(),
              moved.current(),
              Phase.OVER,
              moved.finished(),
              moved.rng());
      return new Applied<>(over, events);
    }
    if (dice == SIX && state.config().extraTurnOnSix() && !finished.contains(player)) {
      return new Applied<>(moved, events);
    }
    return new Applied<>(endTurn(moved, events), events);
  }

  /** §5.4: climbs a ladder or slides down a snake starting on {@code square}. */
  private static int followJump(
      SnakesConfig config, int player, int square, List<SnakesEvent> events) {
    Optional<Jump> jump = jumpAt(config, square);
    if (jump.isEmpty()) {
      return square;
    }
    Jump j = jump.get();
    events.add(
        j.to() > j.from()
            ? new SnakesEvent.Climbed(player, j.from(), j.to())
            : new SnakesEvent.Bitten(player, j.from(), j.to()));
    return j.to();
  }

  /** §7 */
  @Override
  public boolean isTerminal(SnakesState state) {
    return state.phase() == Phase.OVER;
  }

  /** §7 */
  @Override
  public SnakesResult result(SnakesState state) {
    if (!isTerminal(state)) {
      throw new IllegalStateException("the game is not over");
    }
    return new SnakesResult(ranking(state));
  }

  @Override
  public GameTypes<SnakesConfig, SnakesState, SnakesMove, SnakesEvent, SnakesResult> types() {
    return new GameTypes<>(
        SnakesConfig.class,
        SnakesState.class,
        SnakesMove.class,
        SnakesEvent.class,
        SnakesResult.class);
  }

  /** §5.6 */
  private static boolean isGameOver(SnakesState state) {
    int done = state.finished().size();
    return state.config().endCondition() == EndCondition.FIRST_FINISHER
        ? done >= 1
        : done >= state.config().players() - 1;
  }

  /** §5.6: finishers in order, then by position descending, then player index. */
  private static List<Integer> ranking(SnakesState state) {
    List<Integer> ranking = new ArrayList<>(state.finished());
    IntStream.range(0, state.positions().size())
        .boxed()
        .filter(player -> !state.finished().contains(player))
        .sorted(
            Comparator.comparingInt((Integer player) -> state.positions().get(player))
                .reversed()
                .thenComparing(Comparator.naturalOrder()))
        .forEach(ranking::add);
    return List.copyOf(ranking);
  }

  /** §6 */
  private static SnakesState endTurn(SnakesState state, List<SnakesEvent> events) {
    int count = state.positions().size();
    int current = state.current();
    do {
      current = (current + 1) % count;
    } while (state.finished().contains(current) && current != state.current());
    events.add(new SnakesEvent.TurnChanged(current));
    return new SnakesState(
        state.config(), state.positions(), current, state.phase(), state.finished(), state.rng());
  }

  private static SnakesState with(
      SnakesState s, List<Integer> positions, List<Integer> finished, Rng rng) {
    return new SnakesState(s.config(), positions, s.current(), s.phase(), finished, rng);
  }
}
