package com.chaupal.rules.ludo;

import static com.chaupal.rules.ludo.LudoState.HOME;
import static com.chaupal.rules.ludo.LudoState.LAST_TRACK_POSITION;
import static com.chaupal.rules.ludo.LudoState.YARD;

import com.chaupal.rules.GameRules;
import com.chaupal.rules.IllegalMoveException;
import com.chaupal.rules.Rng;
import com.chaupal.rules.ludo.LudoConfig.EndCondition;
import com.chaupal.rules.ludo.LudoState.Phase;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;

/** The Ludo engine (FR-03). Pure and stateless; §-numbers refer to rules-spec/ludo/RULES.md. */
public final class LudoRules
    implements GameRules<LudoConfig, LudoState, LudoMove, LudoEvent, LudoResult> {

  public static final String ID = "ludo";

  private static final int TRACK_LENGTH = 52;
  private static final int SEAT_SPACING = 13;
  private static final int SIX = 6;
  private static final List<List<Integer>> SEATS_BY_PLAYERS =
      List.of(List.of(0, 2), List.of(0, 1, 2), List.of(0, 1, 2, 3));

  @Override
  public String id() {
    return ID;
  }

  @Override
  public int playerCount(LudoConfig config) {
    return config.players();
  }

  /** §3 */
  @Override
  public LudoState initialState(LudoConfig config, String seed) {
    List<Integer> seats = SEATS_BY_PLAYERS.get(config.players() - 2);
    List<List<Integer>> tokens =
        seats.stream().map(seat -> nCopies(config.tokensPerPlayer(), YARD)).toList();
    return new LudoState(config, seats, tokens, 0, Phase.ROLL, null, 0, List.of(), Rng.of(seed));
  }

  /** §1: global main-track square of a token on positions 0..50. */
  public static int globalSquare(int seat, int position) {
    return (SEAT_SPACING * seat + position) % TRACK_LENGTH;
  }

  /** §4 */
  public static boolean canMove(LudoConfig config, int position, int dice) {
    if (position == YARD) {
      return config.entryRolls().contains(dice);
    }
    return position < HOME && position + dice <= HOME;
  }

  /** §4 */
  @Override
  public List<LudoMove> legalMoves(LudoState state, int player) {
    if (state.phase() == Phase.OVER || player != state.current()) {
      return List.of();
    }
    Integer dice = state.dice();
    if (state.phase() == Phase.ROLL || dice == null) {
      return List.of(new LudoMove.Roll());
    }
    return movableTokens(state, player, dice).stream()
        .<LudoMove>map(LudoMove.MoveToken::new)
        .toList();
  }

  /** §4–§7 */
  @Override
  public Applied<LudoState, LudoEvent> apply(LudoState state, LudoMove move) {
    if (!legalMoves(state, state.current()).contains(move)) {
      throw new IllegalMoveException(
          "illegal move " + move + " for player " + state.current() + " in " + state.phase());
    }
    List<LudoEvent> events = new ArrayList<>();
    LudoState next =
        switch (move) {
          case LudoMove.Roll roll -> applyRoll(state, events);
          case LudoMove.MoveToken token -> applyMove(state, token.token(), events);
        };
    return new Applied<>(next, events);
  }

  /** §8 */
  @Override
  public boolean isTerminal(LudoState state) {
    return state.phase() == Phase.OVER;
  }

  /** §8 */
  @Override
  public LudoResult result(LudoState state) {
    if (!isTerminal(state)) {
      throw new IllegalStateException("the game is not over");
    }
    return new LudoResult(ranking(state.config(), state.tokens(), state.finished()));
  }

  /** FR-08: a heuristic computer player, not just the first legal move. */
  @Override
  public LudoMove botMove(LudoState state, int player) {
    if (player != state.current() || state.phase() == Phase.OVER) {
      throw new IllegalStateException("player " + player + " has no legal move");
    }
    return new LudoBot(this).choose(state);
  }

  @Override
  public GameTypes<LudoConfig, LudoState, LudoMove, LudoEvent, LudoResult> types() {
    return new GameTypes<>(
        LudoConfig.class, LudoState.class, LudoMove.class, LudoEvent.class, LudoResult.class);
  }

  /** §6.5: progress = Σ (pos + 1); yard counts 0, home 57. */
  public static int progress(List<Integer> positions) {
    return positions.stream().mapToInt(position -> position + 1).sum();
  }

  /** §5 */
  private static LudoState applyRoll(LudoState state, List<LudoEvent> events) {
    int player = state.current();
    Rng.Draw draw = state.rng().rollDie();
    int dice = (int) draw.value();
    events.add(new LudoEvent.Rolled(player, dice));
    int sixesInRow = dice == SIX ? state.sixesInRow() + 1 : 0;
    LudoState rolled = with(state, state.tokens(), state.finished(), sixesInRow, draw.next());

    int forfeitAfter = state.config().forfeitAfterConsecutiveSixes();
    if (dice == SIX && forfeitAfter > 0 && sixesInRow >= forfeitAfter) {
      events.add(new LudoEvent.Forfeited(player));
      return endTurn(rolled, events);
    }
    if (movableTokens(rolled, player, dice).isEmpty()) {
      events.add(new LudoEvent.NoMove(player));
      return endTurn(rolled, events);
    }
    return phase(rolled, player, Phase.MOVE, dice);
  }

  /** §6 */
  private static LudoState applyMove(LudoState state, int token, List<LudoEvent> events) {
    int player = state.current();
    int dice = requireDice(state);
    int from = state.position(player, token);
    int to = from == YARD ? 0 : from + dice;
    int[][] tokens = mutableCopy(state.tokens());
    tokens[player][token] = to;
    events.add(
        from == YARD
            ? new LudoEvent.Entered(player, token)
            : new LudoEvent.Moved(player, token, from, to));

    boolean captured = captureAt(state, tokens, player, to, events);
    boolean reachedHome = to == HOME;
    if (reachedHome) {
      events.add(new LudoEvent.ReachedHome(player, token));
    }
    List<Integer> finished = finishIfAllHome(state.finished(), tokens, player, events);
    LudoState moved = with(state, immutable(tokens), finished, state.sixesInRow(), state.rng());

    if (isGameOver(moved)) {
      events.add(new LudoEvent.GameOver(ranking(state.config(), moved.tokens(), finished)));
      return phase(moved, player, Phase.OVER, null);
    }
    if (earnsExtraTurn(state.config(), dice, captured, reachedHome) && !finished.contains(player)) {
      return phase(moved, player, Phase.ROLL, null);
    }
    return endTurn(moved, events);
  }

  private static int requireDice(LudoState state) {
    Integer dice = state.dice();
    if (dice == null) {
      throw new IllegalMoveException("no dice value to move with");
    }
    return dice;
  }

  private static boolean earnsExtraTurn(
      LudoConfig config, int dice, boolean captured, boolean reachedHome) {
    return (dice == SIX && config.extraTurnOnSix())
        || (captured && config.extraTurnOnCapture())
        || (reachedHome && config.extraTurnOnHome());
  }

  /** §6.2: sends opponents on the landing square back to the yard. */
  private static boolean captureAt(
      LudoState state, int[][] tokens, int mover, int to, List<LudoEvent> events) {
    if (to > LAST_TRACK_POSITION) {
      return false;
    }
    int square = globalSquare(state.seats().get(mover), to);
    if (state.config().safeSquares().contains(square)) {
      return false;
    }
    boolean captured = false;
    int partner = state.config().partnerOf(mover);
    for (int player = 0; player < tokens.length; player++) {
      if (player == mover || player == partner) {
        continue;
      }
      int seat = state.seats().get(player);
      for (int token = 0; token < tokens[player].length; token++) {
        int position = tokens[player][token];
        if (onTrack(position) && globalSquare(seat, position) == square) {
          tokens[player][token] = YARD;
          events.add(new LudoEvent.Captured(player, token, mover));
          captured = true;
        }
      }
    }
    return captured;
  }

  private static boolean onTrack(int position) {
    return position >= 0 && position <= LAST_TRACK_POSITION;
  }

  /** §6.4 */
  private static List<Integer> finishIfAllHome(
      List<Integer> finished, int[][] tokens, int player, List<LudoEvent> events) {
    if (!IntStream.of(tokens[player]).allMatch(position -> position == HOME)) {
      return finished;
    }
    List<Integer> updated = new ArrayList<>(finished);
    updated.add(player);
    events.add(new LudoEvent.PlayerFinished(player, updated.size()));
    return List.copyOf(updated);
  }

  /** §6.5 */
  private static boolean isGameOver(LudoState state) {
    if (state.config().teams()) {
      return winningTeam(state.config(), state.finished()) != null;
    }
    int done = state.finished().size();
    return state.config().endCondition() == EndCondition.FIRST_FINISHER
        ? done >= 1
        : done >= state.config().players() - 1;
  }

  /** §6.5 Teams: the two players of the team whose members have both finished, if any. */
  public static @Nullable List<Integer> winningTeam(LudoConfig config, List<Integer> finished) {
    if (!config.teams()) {
      return null;
    }
    for (int first = 0; first < 2; first++) {
      List<Integer> team = List.of(first, first + 2);
      if (finished.containsAll(team)) {
        return team;
      }
    }
    return null;
  }

  /** §6.5 */
  private static List<Integer> ranking(
      LudoConfig config, List<List<Integer>> tokens, List<Integer> finished) {
    List<Integer> rest =
        IntStream.range(0, tokens.size())
            .boxed()
            .filter(player -> !finished.contains(player))
            .sorted(
                Comparator.comparingInt((Integer player) -> progress(tokens.get(player)))
                    .reversed()
                    .thenComparing(Comparator.naturalOrder()))
            .toList();
    List<Integer> ranking = new ArrayList<>(finished);
    ranking.addAll(rest);
    List<Integer> winners = winningTeam(config, finished);
    if (winners != null) {
      List<Integer> teamFirst =
          new ArrayList<>(ranking.stream().filter(winners::contains).toList());
      ranking.stream().filter(player -> !winners.contains(player)).forEach(teamFirst::add);
      return List.copyOf(teamFirst);
    }
    return List.copyOf(ranking);
  }

  /** §7 */
  private static LudoState endTurn(LudoState state, List<LudoEvent> events) {
    int count = state.tokens().size();
    int current = state.current();
    do {
      current = (current + 1) % count;
    } while (state.finished().contains(current) && current != state.current());
    events.add(new LudoEvent.TurnChanged(current));
    LudoState reset = with(state, state.tokens(), state.finished(), 0, state.rng());
    return phase(reset, current, Phase.ROLL, null);
  }

  private static List<Integer> movableTokens(LudoState state, int player, int dice) {
    List<Integer> positions = state.tokens().get(player);
    return IntStream.range(0, positions.size())
        .filter(token -> canMove(state.config(), positions.get(token), dice))
        .boxed()
        .toList();
  }

  private static LudoState with(
      LudoState s, List<List<Integer>> tokens, List<Integer> finished, int sixesInRow, Rng rng) {
    return new LudoState(
        s.config(), s.seats(), tokens, s.current(), s.phase(), s.dice(), sixesInRow, finished, rng);
  }

  private static LudoState phase(LudoState s, int current, Phase phase, @Nullable Integer dice) {
    return new LudoState(
        s.config(),
        s.seats(),
        s.tokens(),
        current,
        phase,
        dice,
        s.sixesInRow(),
        s.finished(),
        s.rng());
  }

  private static List<Integer> nCopies(int n, int value) {
    return IntStream.range(0, n).map(i -> value).boxed().toList();
  }

  private static int[][] mutableCopy(List<List<Integer>> tokens) {
    return tokens.stream()
        .map(row -> row.stream().mapToInt(Integer::intValue).toArray())
        .toArray(int[][]::new);
  }

  private static List<List<Integer>> immutable(int[][] tokens) {
    return Arrays.stream(tokens).map(row -> IntStream.of(row).boxed().toList()).toList();
  }
}
