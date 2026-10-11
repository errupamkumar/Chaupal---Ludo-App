package com.chaupal.rules;

import java.util.List;

/**
 * The contract every game engine implements (ADR-0007). Implementations must be pure: the same
 * inputs always give the same outputs, with no clocks, I/O or randomness outside {@link Rng}.
 *
 * @param <C> house-rules configuration
 * @param <S> game state (immutable)
 * @param <M> move
 * @param <E> event emitted by {@link #apply}
 * @param <R> final result
 */
public interface GameRules<C, S, M, E, R> {

  /** Stable identifier, e.g. {@code "ludo"}; also the folder name under {@code rules-spec/}. */
  String id();

  /** How many players a match with this configuration seats. */
  int playerCount(C config);

  S initialState(C config, String seed);

  List<M> legalMoves(S state, int player);

  /**
   * Applies a move of the current player.
   *
   * @throws IllegalMoveException if the move is not in {@link #legalMoves} for the current player
   */
  Applied<S, E> apply(S state, M move);

  boolean isTerminal(S state);

  /**
   * The final result.
   *
   * @throws IllegalStateException if the game is not over
   */
  R result(S state);

  /** Java types of the game's data, used by adapters to (de)serialise them. */
  GameTypes<C, S, M, E, R> types();

  /**
   * The move the server's computer player makes for {@code player} (bot-filled seats and absent
   * players, FR-08). Must be one of {@link #legalMoves}; the default plays the first legal move,
   * games with real choices override it with their own heuristic.
   *
   * @throws IllegalStateException if {@code player} has no legal move
   */
  default M botMove(S state, int player) {
    List<M> legal = legalMoves(state, player);
    if (legal.isEmpty()) {
      throw new IllegalStateException("player " + player + " has no legal move");
    }
    return legal.get(0);
  }

  /** Result of {@link #apply}: the new state and the events it produced, in order. */
  record Applied<S, E>(S state, List<E> events) {
    public Applied {
      events = List.copyOf(events);
    }
  }

  /** Java types of a game's data, for serialisation by adapters (REST, WebSocket). */
  record GameTypes<C, S, M, E, R>(
      Class<C> config, Class<S> state, Class<M> move, Class<E> event, Class<R> result) {}
}
