package com.chaupal.match.live;

import com.chaupal.identity.PlayerId;
import com.chaupal.match.MatchFinished;
import com.chaupal.match.live.ProtocolException.Code;
import com.chaupal.match.live.QuickMatchPresets.Preset;
import com.chaupal.platform.ratelimit.TokenBucket;
import com.chaupal.platform.ratelimit.WindowLimiter;
import com.chaupal.rules.GameRegistry;
import com.chaupal.rules.GameRules;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Private rooms, quick-match queues and live matches (FR-07, FR-08). Each match has its own lock,
 * so messages for one match are applied one at a time in arrival order. Messages to players are
 * collected under the lock and sent after it is released, so a slow connection never stalls a
 * match. Quick-match queues ({@link QuickMatchQueues}) have one lock of their own.
 *
 * <p>Single realtime node for now: matches live in this node's memory and every turn is snapshotted
 * to Redis, so after a restart {@link #recover()} rebuilds them and players resume (ADR-0008;
 * multi-node ownership is follow-up F-05).
 */
@Service
public class MatchService {

  private static final Logger log = LoggerFactory.getLogger(MatchService.class);

  /** Emoji reactions and quick-chat lines a player may send in a match (FR-12, no free text). */
  public static final Set<String> EMOTES =
      Set.of(
          "namaste",
          "laugh",
          "wow",
          "angry",
          "cry",
          "clap",
          "fire",
          "heart",
          "thumbs",
          "oops",
          "hurry",
          "wellPlayed",
          "goodLuck",
          "thanks");

  /** A message to deliver once the match lock is released. */
  record Outgoing(PlayerId player, Envelope envelope) {}

  private final GameRegistry games;
  private final MatchRedisStore store;
  private final MatchOutbound outbound;
  private final MatchFinishedPublisher finishedPublisher;
  private final JsonMapper json;
  private final Clock clock;
  private final MeterRegistry meters;
  private final MatchSettings settings;
  private final QuickMatchPresets presets;
  private final WindowLimiter<PlayerId> failedJoins;
  private final WindowLimiter<String> failedJoinsByAddress;
  private final Map<UUID, LiveMatch<?, ?, ?, ?, ?>> byId = new ConcurrentHashMap<>();
  private final Map<String, UUID> waitingByCode = new ConcurrentHashMap<>();
  private final Map<PlayerId, UUID> openRoomByCreator = new ConcurrentHashMap<>();
  private final Map<PlayerId, TokenBucket> reactionBuckets = new ConcurrentHashMap<>();
  private final QuickMatchQueues queues = new QuickMatchQueues();

  MatchService(
      GameRegistry games,
      MatchRedisStore store,
      MatchOutbound outbound,
      MatchFinishedPublisher finishedPublisher,
      JsonMapper json,
      Clock clock,
      MeterRegistry meters,
      MatchSettings settings) {
    this.games = games;
    this.store = store;
    this.outbound = outbound;
    this.finishedPublisher = finishedPublisher;
    this.json = json;
    this.clock = clock;
    this.meters = meters;
    this.settings = settings;
    this.presets = new QuickMatchPresets(json);
    this.failedJoins =
        new WindowLimiter<>(settings.failedJoinsPerWindow(), settings.failedJoinWindow(), clock);
    this.failedJoinsByAddress =
        new WindowLimiter<>(settings.failedJoinsPerAddress(), settings.failedJoinWindow(), clock);
    Gauge.builder("chaupal.match.live", byId, Map::size)
        .description("Rooms and matches held in memory on this node")
        .register(meters);
    Gauge.builder("chaupal.match.queued", this, MatchService::queuedPlayers)
        .description("Players waiting for a quick match on this node")
        .register(meters);
  }

  /** Creates a room with a player who sent no profile. */
  public void createRoom(PlayerId creator, String gameId, JsonNode config) {
    createRoom(creator, gameId, config, SeatProfile.anonymous());
  }

  /**
   * Creates a room; the creator takes seat 0 and receives the 6-digit code to share. A player has
   * at most one open room: creating another closes the previous one.
   */
  public void createRoom(PlayerId creator, String gameId, JsonNode config, SeatProfile profile) {
    GameRules<?, ?, ?, ?, ?> rules = rules(gameId);
    leaveQueue(creator);
    UUID previous = openRoomByCreator.remove(creator);
    LiveMatch<?, ?, ?, ?, ?> previousRoom = previous == null ? null : byId.get(previous);
    if (previousRoom != null) {
      run(previousRoom, this::closeWaitingRoom);
    }
    UUID matchId = UUID.randomUUID();
    String code = store.reserveRoomCode(matchId);
    LiveMatch<?, ?, ?, ?, ?> match;
    try {
      match = LiveMatch.create(matchId, code, rules, config, json, clock.instant());
    } catch (ProtocolException e) {
      store.releaseRoomCode(code, matchId);
      throw e;
    }
    byId.put(matchId, match);
    waitingByCode.put(code, matchId);
    openRoomByCreator.put(creator, matchId);
    meters.counter("chaupal.rooms.created", "game", gameId).increment();
    run(match, m -> seat(m, creator, profile, Envelope.ROOM_CREATED));
  }

  /** Joins a room by code, without a profile. */
  public void joinRoom(PlayerId player, String code, String address) {
    joinRoom(player, code, address, SeatProfile.anonymous());
  }

  /**
   * Joins a room by code; when the room fills, the match starts and everyone gets the state. Wrong
   * codes are limited per player and per network address, so codes cannot be guessed by minting new
   * guest accounts (review finding C2).
   */
  public void joinRoom(PlayerId player, String code, String address, SeatProfile profile) {
    if (failedJoins.isBlocked(player) || failedJoinsByAddress.isBlocked(address)) {
      throw new ProtocolException(Code.JOIN_LOCKED, "too many wrong codes; try again later");
    }
    UUID matchId = waitingByCode.get(code);
    LiveMatch<?, ?, ?, ?, ?> match = matchId == null ? null : byId.get(matchId);
    if (match == null) {
      failedJoins.tryAcquire(player);
      failedJoinsByAddress.tryAcquire(address);
      throw new ProtocolException(Code.ROOM_NOT_FOUND, "no room with that code");
    }
    leaveQueue(player);
    run(match, m -> seat(m, player, profile, Envelope.MATCH_UPDATE));
  }

  /**
   * Puts the player in the queue of a quick-match table (FR-07 matchmaking). As soon as enough
   * people wait, a match starts; if the table stays short for {@link MatchSettings#botFillAfter},
   * the empty seats go to the server's computer (BRD: instant bot fill), disclosed as computers.
   */
  public void joinQueue(PlayerId player, String presetId, SeatProfile profile) {
    Preset preset = presets.require(presetId);
    rules(preset.game());
    int capacity = preset.config().get("players").asInt();
    QuickMatchQueues.Joined joined =
        queues.join(presetId, capacity, player, profile, clock.instant());
    meters.counter("chaupal.queue.joined", "preset", presetId).increment();
    if (joined.full()) {
      startQuickMatch(preset, joined.table(), false);
    } else {
      sendWaiting(preset, joined.stillWaiting(), capacity);
    }
  }

  /** Takes the player out of any quick-match queue. */
  public void leaveQueue(PlayerId player) {
    queues.leave(player);
  }

  /** Applies a player's move and sends every player their view of the new state. */
  public void move(PlayerId player, UUID matchId, JsonNode move, long expectedSeq) {
    LiveMatch<?, ?, ?, ?, ?> match = find(matchId);
    run(match, m -> applyMove(m, player, move, expectedSeq));
  }

  /** Re-sends the current state to a reconnecting player (FR-08), also after the match ended. */
  public void resume(PlayerId player, UUID matchId) {
    LiveMatch<?, ?, ?, ?, ?> match = find(matchId);
    run(match, m -> resumeView(m, player));
    meters.counter("chaupal.match.resumes").increment();
  }

  /**
   * Sends an emoji reaction or quick-chat line to the other people at the table (FR-12). Only fixed
   * ids are accepted (no free text with strangers, BRD scope) and they are rate-limited.
   */
  public void react(PlayerId player, UUID matchId, String emote) {
    if (!EMOTES.contains(emote)) {
      throw new ProtocolException(Code.BAD_REQUEST, "unknown reaction");
    }
    TokenBucket bucket =
        reactionBuckets.computeIfAbsent(
            player,
            p -> new TokenBucket(settings.reactionBurst(), settings.reactionsPerSecond(), clock));
    if (!bucket.tryConsume()) {
      throw new ProtocolException(Code.RATE_LIMITED, "slow down");
    }
    LiveMatch<?, ?, ?, ?, ?> match = find(matchId);
    run(
        match,
        m -> {
          int seat = m.seatOf(player);
          ObjectNode payload = json.createObjectNode();
          payload.put("seat", seat);
          payload.put("emote", emote);
          Envelope reaction =
              Envelope.of(Envelope.MATCH_REACTION, m.id().toString(), null, payload);
          return m.humansPresent().stream()
              .filter(other -> !other.equals(player))
              .map(other -> new Outgoing(other, reaction))
              .toList();
        });
    meters.counter("chaupal.match.reactions").increment();
  }

  /**
   * The player leaves. A waiting room closes when empty; in a running match the server plays the
   * leaver's turns, and the match ends as abandoned once every person has left.
   */
  public void leave(PlayerId player, UUID matchId) {
    LiveMatch<?, ?, ?, ?, ?> match = find(matchId);
    run(match, m -> leaveMatch(m, player));
  }

  /**
   * A player's connection opened or closed. While disconnected, their turns are played after the
   * shorter {@link MatchSettings#disconnectedTurnTimeout()} so the others are not kept waiting, and
   * they stop waiting in quick-match queues.
   */
  public void connectionChanged(PlayerId player, boolean connected) {
    if (!connected) {
      leaveQueue(player);
      reactionBuckets.remove(player);
    }
    for (LiveMatch<?, ?, ?, ?, ?> match : List.copyOf(byId.values())) {
      if (match.isSeated(player)) {
        run(
            match,
            m -> {
              m.setConnected(player, connected);
              return List.of();
            });
      }
    }
  }

  /**
   * Housekeeping, called several times a second: plays computer turns and expired turns for absent
   * players, fills quick matches with computers, ends idle matches, closes stale rooms and forgets
   * finished matches after the retention period.
   */
  public void sweep() {
    for (LiveMatch<?, ?, ?, ?, ?> match : List.copyOf(byId.values())) {
      try {
        run(match, this::sweepOne);
      } catch (RuntimeException e) {
        log.error("sweeping match {} failed", match.id(), e);
      }
    }
    fillQueuesWithBots();
  }

  /**
   * Rebuilds the running matches of this node from their Redis snapshots after a restart, so
   * players who reconnect resume where they were (FR-08). Returns how many were restored.
   */
  public int recover() {
    int restored = 0;
    for (String snapshot : store.loadSnapshots()) {
      try {
        JsonNode node = json.readTree(snapshot);
        GameRules<?, ?, ?, ?, ?> rules = rules(node.get("game").asString());
        LiveMatch<?, ?, ?, ?, ?> match = LiveMatch.restore(node, rules, json, clock.instant());
        if (!match.isOver() && byId.putIfAbsent(match.id(), match) == null) {
          restored++;
        }
      } catch (RuntimeException e) {
        log.warn("could not restore a match snapshot", e);
      }
    }
    meters.counter("chaupal.match.recovered").increment(restored);
    log.info("restored {} running matches from Redis", restored);
    return restored;
  }

  int liveMatches() {
    return byId.size();
  }

  int queuedPlayers() {
    return queues.size();
  }

  private GameRules<?, ?, ?, ?, ?> rules(String gameId) {
    return games
        .find(gameId)
        .orElseThrow(() -> new ProtocolException(Code.UNKNOWN_GAME, "unknown game " + gameId));
  }

  private void fillQueuesWithBots() {
    for (QuickMatchQueues.Due due : queues.due(clock.instant(), settings.botFillAfter())) {
      startQuickMatch(presets.require(due.presetId()), due.players(), true);
    }
  }

  private void startQuickMatch(
      Preset preset, List<QuickMatchQueues.Waiting> group, boolean fillWithBots) {
    LiveMatch<?, ?, ?, ?, ?> match =
        LiveMatch.create(
            UUID.randomUUID(), "", rules(preset.game()), preset.config(), json, clock.instant());
    byId.put(match.id(), match);
    meters
        .counter(
            "chaupal.queue.matched", "preset", preset.id(), "bots", String.valueOf(fillWithBots))
        .increment();
    run(
        match,
        m -> {
          Instant now = clock.instant();
          for (QuickMatchQueues.Waiting waiting : group) {
            m.join(waiting.player(), waiting.profile(), now);
          }
          if (fillWithBots) {
            m.fillWithBots(now);
          }
          started(m);
          return updates(m, List.of());
        });
  }

  private void sendWaiting(Preset preset, List<QuickMatchQueues.Waiting> queue, int capacity) {
    ObjectNode payload = json.createObjectNode();
    payload.put("preset", preset.id());
    payload.put("waiting", queue.size());
    payload.put("capacity", capacity);
    payload.put("botFillSeconds", settings.botFillAfter().toSeconds());
    Envelope waiting = Envelope.of(Envelope.QUEUE_WAITING, null, null, payload);
    queue.forEach(w -> outbound.send(w.player(), waiting));
  }

  private <C, S, M, E, R> List<Outgoing> sweepOne(LiveMatch<C, S, M, E, R> match) {
    Instant now = clock.instant();
    Instant finishedAt = match.finishedAt();
    if (finishedAt != null) {
      if (!now.isBefore(finishedAt.plus(settings.finishedRetention()))) {
        byId.remove(match.id());
      }
      return List.of();
    }
    if (match.waitingSince(now, settings.waitingRoomTtl())) {
      return closeWaitingRoom(match);
    }
    if (match.idleSince(now, settings.abandonAfter())) {
      match.abandon(now);
      return finishAndBroadcast(match, List.of());
    }
    if (match.turnExpired(
        now, settings.turnTimeout(), settings.disconnectedTurnTimeout(), settings.botTurnDelay())) {
      meters.counter("chaupal.match.auto_moves").increment();
      return commitAndBroadcast(match, match.prepareAutomaticMove());
    }
    return List.of();
  }

  private <C, S, M, E, R> List<Outgoing> seat(
      LiveMatch<C, S, M, E, R> match, PlayerId player, SeatProfile profile, String type) {
    boolean wasStarted = match.isStarted();
    int seat = match.join(player, profile, clock.instant());
    if (!match.isStarted()) {
      // Everyone in the room sees who has arrived so far.
      List<Outgoing> out = new ArrayList<>();
      List<PlayerId> players = match.players();
      for (int s = 0; s < players.size(); s++) {
        String messageType = s == seat ? type : Envelope.MATCH_UPDATE;
        out.add(
            new Outgoing(
                players.get(s),
                Envelope.of(
                    messageType, match.id().toString(), null, match.viewFor(s, List.of(), json))));
      }
      return out;
    }
    if (!wasStarted) {
      // The room is full: free its code at once so codes are never held by running matches.
      waitingByCode.remove(match.code(), match.id());
      openRoomByCreator.values().remove(match.id());
      try {
        store.releaseRoomCode(match.code(), match.id());
      } catch (RuntimeException e) {
        log.warn("could not release the code of match {}", match.id(), e);
      }
      started(match);
    }
    return updates(match, List.of());
  }

  /** Records the start of a match; a Redis hiccup must not hide the start from the players. */
  private <C, S, M, E, R> void started(LiveMatch<C, S, M, E, R> match) {
    try {
      store.saveSnapshot(match.id(), match.snapshotJson(null, json));
    } catch (RuntimeException e) {
      log.warn("could not record the start of match {} in Redis", match.id(), e);
    }
    meters.counter("chaupal.match.started", "game", match.gameId()).increment();
    log.info("match started matchId={} game={}", match.id(), match.gameId());
  }

  private <C, S, M, E, R> List<Outgoing> applyMove(
      LiveMatch<C, S, M, E, R> match, PlayerId player, JsonNode move, long expectedSeq) {
    return commitAndBroadcast(match, match.prepareMove(player, move, expectedSeq, json));
  }

  /** Persist first, then apply: a Redis failure leaves the match exactly as it was. */
  private <C, S, M, E, R> List<Outgoing> commitAndBroadcast(
      LiveMatch<C, S, M, E, R> match, LiveMatch<C, S, M, E, R>.Pending pending) {
    store.saveSnapshot(match.id(), match.snapshotJson(pending, json));
    match.commit(pending, clock.instant());
    return match.isOver()
        ? finishAndBroadcast(match, pending.events())
        : updates(match, pending.events());
  }

  private <C, S, M, E, R> List<Outgoing> leaveMatch(
      LiveMatch<C, S, M, E, R> match, PlayerId player) {
    match.leave(player);
    if (!match.isStarted()) {
      openRoomByCreator.remove(player, match.id());
      return match.isEmpty() ? closeWaitingRoom(match) : updates(match, List.of());
    }
    if (match.everyoneLeft() && !match.isOver()) {
      match.abandon(clock.instant());
      return finishAndBroadcast(match, List.of());
    }
    return updates(match, List.of());
  }

  private <C, S, M, E, R> List<Outgoing> resumeView(
      LiveMatch<C, S, M, E, R> match, PlayerId player) {
    int seat = match.seatOf(player);
    return List.of(new Outgoing(player, update(match, seat, List.of())));
  }

  private <C, S, M, E, R> List<Outgoing> finishAndBroadcast(
      LiveMatch<C, S, M, E, R> match, List<E> events) {
    LiveMatch.Outcome outcome = match.outcome();
    try {
      publishFinished(match, outcome);
    } catch (RuntimeException e) {
      // Players still see the end of their match; the missing record is counted and alerted on.
      meters.counter("chaupal.match.record_failures").increment();
      log.error("could not record finished match {}", match.id(), e);
    }
    try {
      store.deleteSnapshot(match.id()); // a finished match is never restored after a restart
    } catch (RuntimeException e) {
      log.warn("could not delete the snapshot of finished match {}", match.id(), e);
    }
    meters
        .counter(
            "chaupal.match.finished", "game", match.gameId(), "outcome", String.valueOf(outcome))
        .increment();
    log.info("match finished matchId={} outcome={} moves={}", match.id(), outcome, match.seq() - 1);
    return updates(match, events); // the match stays readable until the retention period ends
  }

  private <C, S, M, E, R> void publishFinished(
      LiveMatch<C, S, M, E, R> match, LiveMatch.@Nullable Outcome outcome) {
    finishedPublisher.publish(
        new MatchFinished(
            match.id(),
            match.gameId(),
            match.seed(),
            match.configJson(json),
            match.movesJson(json),
            match.players().stream().map(PlayerId::toString).toList(),
            match.ranking(json),
            String.valueOf(outcome),
            clock.instant(),
            match.botSeats()));
  }

  private <C, S, M, E, R> List<Outgoing> updates(LiveMatch<C, S, M, E, R> match, List<E> events) {
    List<PlayerId> players = match.players();
    List<Outgoing> out = new ArrayList<>(players.size());
    for (int seat = 0; seat < players.size(); seat++) {
      PlayerId player = players.get(seat);
      // Computers have no connection; someone who left may already be in another room.
      if (!match.isBot(seat) && !match.hasLeft(player)) {
        out.add(new Outgoing(player, update(match, seat, events)));
      }
    }
    return out;
  }

  private <C, S, M, E, R> Envelope update(
      LiveMatch<C, S, M, E, R> match, int seat, List<E> events) {
    return Envelope.of(
        Envelope.MATCH_UPDATE,
        match.id().toString(),
        match.seq(),
        match.viewFor(seat, events, json));
  }

  /**
   * Closes a room that has not started (call under its lock) and tells anyone still waiting in it.
   * Rechecks isStarted because a join may have filled the room in the meantime.
   */
  private List<Outgoing> closeWaitingRoom(LiveMatch<?, ?, ?, ?, ?> match) {
    if (match.isStarted()) {
      return List.of();
    }
    byId.remove(match.id(), match);
    waitingByCode.remove(match.code(), match.id());
    openRoomByCreator.values().remove(match.id());
    store.releaseRoomCode(match.code(), match.id());
    ObjectNode payload = json.createObjectNode();
    payload.put("code", Code.ROOM_EXPIRED.name());
    payload.put("message", "the room closed");
    Envelope closed = Envelope.of(Envelope.ERROR, match.id().toString(), null, payload);
    return match.players().stream().map(p -> new Outgoing(p, closed)).toList();
  }

  private LiveMatch<?, ?, ?, ?, ?> find(UUID matchId) {
    LiveMatch<?, ?, ?, ?, ?> match = byId.get(matchId);
    if (match == null) {
      throw new ProtocolException(Code.NOT_IN_MATCH, "no live match with that id");
    }
    return match;
  }

  /** Runs an action under the match lock, then delivers its messages outside the lock. */
  private <T extends LiveMatch<?, ?, ?, ?, ?>> void run(
      T match, Function<T, List<Outgoing>> action) {
    List<Outgoing> out;
    match.lock().lock();
    try {
      out = action.apply(match);
    } finally {
      match.lock().unlock();
    }
    out.forEach(o -> outbound.send(o.player(), o.envelope()));
  }
}
