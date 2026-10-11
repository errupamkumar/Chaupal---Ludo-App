package com.chaupal.rules.ludo;

import static com.chaupal.rules.ludo.LudoState.LAST_TRACK_POSITION;
import static com.chaupal.rules.ludo.LudoState.YARD;

import com.chaupal.rules.GameRules.Applied;
import java.util.List;

/**
 * The server's computer player for Ludo (FR-08: it plays for disconnected players and fills empty
 * seats in quick matches). It scores every legal move with the same heuristic as the app's "medium"
 * level ({@code mobile/src/games/ludo/ai/ludoBot.ts}) and is deterministic: ties go to the lowest
 * token. Partners in Team Up are never treated as threats.
 */
final class LudoBot {

  private static final int CAPTURE = 100;
  private static final int REACH_HOME = 80;
  private static final int ENTER = 60;
  private static final int ENTER_HOME_COLUMN = 40;
  private static final int LAND_ON_SAFE = 20;
  private static final int ESCAPE_DANGER = 30;
  private static final int END_IN_DANGER = -45;
  private static final double PROGRESS_PER_STEP = 0.1;
  private static final int TRACK_LENGTH = 52;
  private static final int SEAT_SPACING = 13;
  private static final int MAX_ROLL = 6;

  private final LudoRules rules;

  LudoBot(LudoRules rules) {
    this.rules = rules;
  }

  /** The bot's move for the current player; the state must have a legal move. */
  LudoMove choose(LudoState state) {
    List<LudoMove> legal = rules.legalMoves(state, state.current());
    LudoMove best = legal.get(0);
    if (!(best instanceof LudoMove.MoveToken)) {
      return best;
    }
    double bestScore = Double.NEGATIVE_INFINITY;
    for (LudoMove move : legal) {
      if (move instanceof LudoMove.MoveToken token) {
        double score = score(state, token.token());
        if (score > bestScore) {
          best = move;
          bestScore = score;
        }
      }
    }
    return best;
  }

  private double score(LudoState state, int token) {
    int player = state.current();
    int seat = state.seats().get(player);
    int from = state.position(player, token);
    Applied<LudoState, LudoEvent> applied = rules.apply(state, new LudoMove.MoveToken(token));
    int to = applied.state().position(player, token);
    double score = 0;
    if (applied.events().stream().anyMatch(LudoEvent.Captured.class::isInstance)) {
      score += CAPTURE;
    }
    if (applied.events().stream().anyMatch(LudoEvent.ReachedHome.class::isInstance)) {
      score += REACH_HOME;
    }
    if (from == YARD) {
      score += ENTER;
    }
    if (from <= LAST_TRACK_POSITION && to > LAST_TRACK_POSITION) {
      score += ENTER_HOME_COLUMN;
    }
    if (to <= LAST_TRACK_POSITION
        && state.config().safeSquares().contains(LudoRules.globalSquare(seat, to))) {
      score += LAND_ON_SAFE;
    }
    if (from != YARD && threatened(state, player, from)) {
      score += ESCAPE_DANGER;
    }
    if (threatened(applied.state(), player, to)) {
      score += END_IN_DANGER;
    }
    return score + Math.max(0, to - Math.max(from, 0)) * PROGRESS_PER_STEP;
  }

  /** Whether an opponent could land on {@code position} of {@code player} with its next roll. */
  static boolean threatened(LudoState state, int player, int position) {
    if (position < 0 || position > LAST_TRACK_POSITION) {
      return false;
    }
    int square = LudoRules.globalSquare(state.seats().get(player), position);
    if (state.config().safeSquares().contains(square)) {
      return false;
    }
    int partner = state.config().partnerOf(player);
    for (int other = 0; other < state.tokens().size(); other++) {
      if (other != player && other != partner && canHit(state, other, square)) {
        return true;
      }
    }
    return false;
  }

  /** Whether one of {@code other}'s tokens could land on global {@code square} next roll. */
  private static boolean canHit(LudoState state, int other, int square) {
    int seat = state.seats().get(other);
    for (int pos : state.tokens().get(other)) {
      if (pos >= 0 && pos <= LAST_TRACK_POSITION) {
        int distance = Math.floorMod(square - LudoRules.globalSquare(seat, pos), TRACK_LENGTH);
        if (distance >= 1 && distance <= MAX_ROLL) {
          return true;
        }
      } else if (pos == YARD && square == (SEAT_SPACING * seat) % TRACK_LENGTH) {
        return true;
      }
    }
    return false;
  }
}
