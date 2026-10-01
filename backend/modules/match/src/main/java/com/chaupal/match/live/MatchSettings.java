package com.chaupal.match.live;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Tunable match timings and abuse limits ({@code chaupal.match.*}); nothing live-ops may tune is
 * hard-coded (build prompt §4).
 *
 * @param turnTimeout after this, the server plays the current player's turn (FR-08)
 * @param waitingRoomTtl an unfilled room closes after this
 * @param abandonAfter a match with no human move for this long ends as abandoned
 * @param finishedRetention a finished match stays readable (resume) for this long
 * @param messageBurst WebSocket messages a connection may send in a burst
 * @param messagesPerSecond sustained WebSocket message rate per connection
 * @param failedJoinsPerWindow wrong room codes allowed per player per window
 * @param failedJoinWindow window for counting wrong room codes
 */
@ConfigurationProperties("chaupal.match")
public record MatchSettings(
    @DefaultValue("30s") Duration turnTimeout,
    @DefaultValue("30m") Duration waitingRoomTtl,
    @DefaultValue("10m") Duration abandonAfter,
    @DefaultValue("2m") Duration finishedRetention,
    @DefaultValue("20") int messageBurst,
    @DefaultValue("5") double messagesPerSecond,
    @DefaultValue("5") int failedJoinsPerWindow,
    @DefaultValue("5m") Duration failedJoinWindow) {}
