package com.chaupal.match;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Published once when an online match ends (domain event, outbox ADR-0006). Carries everything
 * needed to replay the match: seed, configuration and move log. Contains no personal data.
 *
 * @param players player ids by seat
 * @param ranking seats in finishing order
 * @param config the house rules as JSON
 * @param moves the move log as a JSON array
 * @param outcome {@code COMPLETED}, or {@code ABANDONED} when no human was playing any more
 * @param botSeats seats played by the server's computer (quick-match fill)
 */
public record MatchFinished(
    UUID matchId,
    String game,
    String seed,
    String config,
    String moves,
    List<String> players,
    List<Integer> ranking,
    String outcome,
    Instant finishedAt,
    List<Integer> botSeats) {

  public MatchFinished {
    players = List.copyOf(players);
    ranking = List.copyOf(ranking);
    botSeats = List.copyOf(botSeats);
  }

  /** Whether a person (not the server's computer) played this seat: only they earn rewards. */
  public boolean isHuman(int seat) {
    return !botSeats.contains(seat);
  }
}
