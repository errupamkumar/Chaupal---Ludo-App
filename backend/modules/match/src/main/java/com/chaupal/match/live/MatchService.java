package com.chaupal.match.live;

import com.chaupal.identity.PlayerId;
import com.chaupal.match.MatchFinished;
import com.chaupal.match.live.ProtocolException.Code;
import com.chaupal.rules.GameRegistry;
import com.chaupal.rules.GameRules;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Private rooms and live matches (FR-07). Each match is guarded by its own lock, so two players'
 * messages for the same match are applied one at a time in arrival order.
 */
@Service
public class MatchService {

  private static final Logger log = LoggerFactory.getLogger(MatchService.class);

  private final GameRegistry games;
  private final MatchRedisStore store;
  private final MatchOutbound outbound;
  private final MatchFinishedPublisher finishedPublisher;
  private final JsonMapper json;
  private final Clock clock;
  private final MeterRegistry meters;
  private final Map<UUID, LiveMatch<?, ?, ?, ?, ?>> byId = new ConcurrentHashMap<>();
  private final Map<String, UUID> byCode = new ConcurrentHashMap<>();

  MatchService(
      GameRegistry games,
      MatchRedisStore store,
      MatchOutbound outbound,
      MatchFinishedPublisher finishedPublisher,
      JsonMapper json,
      Clock clock,
      MeterRegistry meters) {
    this.games = games;
    this.store = store;
    this.outbound = outbound;
    this.finishedPublisher = finishedPublisher;
    this.json = json;
    this.clock = clock;
    this.meters = meters;
  }

  /** Creates a room; the creator takes seat 0 and receives the 6-digit code to share. */
  public void createRoom(PlayerId creator, String gameId, JsonNode config) {
    GameRules<?, ?, ?, ?, ?> rules =
        games
            .find(gameId)
            .orElseThrow(() -> new ProtocolException(Code.UNKNOWN_GAME, "unknown game " + gameId));
    UUID matchId = UUID.randomUUID();
    String code = store.reserveRoomCode(matchId);
    LiveMatch<?, ?, ?, ?, ?> match;
    try {
      match = LiveMatch.create(matchId, code, rules, config, json);
    } catch (ProtocolException e) {
      store.releaseRoomCode(code);
      throw e;
    }
    byId.put(matchId, match);
    byCode.put(code, matchId);
    meters.counter("chaupal.rooms.created", "game", gameId).increment();
    withLock(match, () -> seat(match, creator, Envelope.ROOM_CREATED));
  }

  /** Joins a room by code; when the room fills, the match starts and everyone gets the state. */
  public void joinRoom(PlayerId player, String code) {
    UUID matchId = byCode.get(code);
    LiveMatch<?, ?, ?, ?, ?> match = matchId == null ? null : byId.get(matchId);
    if (match == null) {
      throw new ProtocolException(Code.ROOM_NOT_FOUND, "no room with that code");
    }
    withLock(match, () -> seat(match, player, Envelope.MATCH_UPDATE));
  }

  /** Applies a move and sends every player their view of the new state. */
  public void move(PlayerId player, UUID matchId, JsonNode move, long expectedSeq) {
    LiveMatch<?, ?, ?, ?, ?> match = find(matchId);
    withLock(match, () -> applyMove(match, player, move, expectedSeq));
  }

  /** Re-sends the current state to a reconnecting player (FR-08 resume). */
  public void resume(PlayerId player, UUID matchId) {
    LiveMatch<?, ?, ?, ?, ?> match = find(matchId);
    withLock(
        match,
        () -> {
          int seat = match.seatOf(player);
          sendUpdate(match, player, seat, List.of());
          meters.counter("chaupal.match.resumes").increment();
        });
  }

  private <C, S, M, E, R> void seat(LiveMatch<C, S, M, E, R> match, PlayerId player, String type) {
    boolean wasStarted = match.isStarted();
    int seat = match.join(player);
    if (!match.isStarted()) {
      outbound.send(
          player,
          Envelope.of(type, match.id().toString(), null, match.viewFor(seat, List.of(), json)));
      return;
    }
    if (!wasStarted) {
      meters.counter("chaupal.match.started", "game", match.gameId()).increment();
      log.info("match started matchId={} game={}", match.id(), match.gameId());
      snapshot(match);
    }
    broadcast(match, List.of());
  }

  private <C, S, M, E, R> void applyMove(
      LiveMatch<C, S, M, E, R> match, PlayerId player, JsonNode move, long expectedSeq) {
    List<E> events = match.move(player, move, expectedSeq, json);
    snapshot(match);
    broadcast(match, events);
    if (match.isOver()) {
      finish(match);
    }
  }

  private <C, S, M, E, R> void finish(LiveMatch<C, S, M, E, R> match) {
    finishedPublisher.publish(
        new MatchFinished(
            match.id(),
            match.gameId(),
            match.seed(),
            match.configJson(json),
            match.movesJson(json),
            match.players().stream().map(PlayerId::toString).toList(),
            match.ranking(json),
            clock.instant()));
    store.releaseRoomCode(match.code());
    byCode.remove(match.code());
    byId.remove(match.id());
    meters.counter("chaupal.match.finished", "game", match.gameId()).increment();
    log.info("match finished matchId={} moves={}", match.id(), match.seq() - 1);
  }

  private <C, S, M, E, R> void broadcast(LiveMatch<C, S, M, E, R> match, List<E> events) {
    List<PlayerId> players = match.players();
    for (int seat = 0; seat < players.size(); seat++) {
      sendUpdate(match, players.get(seat), seat, events);
    }
  }

  private <C, S, M, E, R> void sendUpdate(
      LiveMatch<C, S, M, E, R> match, PlayerId player, int seat, List<E> events) {
    ObjectNode view = match.viewFor(seat, events, json);
    outbound.send(
        player, Envelope.of(Envelope.MATCH_UPDATE, match.id().toString(), match.seq(), view));
  }

  private <C, S, M, E, R> void snapshot(LiveMatch<C, S, M, E, R> match) {
    ObjectNode snapshot = json.createObjectNode();
    snapshot.put("matchId", match.id().toString());
    snapshot.put("game", match.gameId());
    snapshot.put("seed", match.seed());
    snapshot.put("seq", match.seq());
    snapshot.put("config", match.configJson(json));
    snapshot.put("moves", match.movesJson(json));
    snapshot.set(
        "players", json.valueToTree(match.players().stream().map(PlayerId::toString).toList()));
    store.saveSnapshot(match.id(), json.writeValueAsString(snapshot));
  }

  private LiveMatch<?, ?, ?, ?, ?> find(UUID matchId) {
    LiveMatch<?, ?, ?, ?, ?> match = byId.get(matchId);
    if (match == null) {
      throw new ProtocolException(Code.NOT_IN_MATCH, "no live match with that id");
    }
    return match;
  }

  private static void withLock(LiveMatch<?, ?, ?, ?, ?> match, Runnable action) {
    match.lock().lock();
    try {
      action.run();
    } finally {
      match.lock().unlock();
    }
  }
}
