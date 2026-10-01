package com.chaupal.match.live;

import com.chaupal.identity.PlayerId;
import com.chaupal.match.live.ProtocolException.Code;
import com.chaupal.rules.GameRules;
import com.chaupal.rules.GameRules.Applied;
import com.chaupal.rules.InvalidConfigException;
import com.chaupal.rules.Rng;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.ReentrantLock;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JavaType;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.MapperFeature;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * One online match, authoritative on the server (CR-8): the seed stays on the server until the
 * match ends, every move is checked against {@code legalMoves} and the expected sequence number,
 * and dice come only from the server-side RNG.
 *
 * <p>Moves are two-phase: {@link #prepareMove} validates and computes the next state without
 * changing anything, the caller persists it, and only then {@link #commit} applies it. A failure in
 * between leaves the match untouched. Not thread-safe by itself: callers hold {@link #lock()}.
 */
public final class LiveMatch<C, S, M, E, R> {

  /** How a match ended. */
  public enum Outcome {
    COMPLETED,
    ABANDONED
  }

  /** A validated move and its result, not yet applied. */
  public final class Pending {
    private final M move;
    private final Applied<S, E> applied;
    private final boolean automatic;

    private Pending(M move, Applied<S, E> applied, boolean automatic) {
      this.move = move;
      this.applied = applied;
      this.automatic = automatic;
    }

    public List<E> events() {
      return applied.events();
    }

    public boolean automatic() {
      return automatic;
    }
  }

  /** Reads house rules strictly: no unknown, missing or null fields, no "2" or 2.5 for ints. */
  public static final JsonMapper STRICT_CONFIG =
      JsonMapper.builder()
          .enable(
              DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES,
              DeserializationFeature.FAIL_ON_MISSING_CREATOR_PROPERTIES,
              DeserializationFeature.FAIL_ON_NULL_CREATOR_PROPERTIES,
              DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES)
          .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT)
          .disable(MapperFeature.ALLOW_COERCION_OF_SCALARS)
          .build();

  private final UUID id;
  private final String code;
  private final GameRules<C, S, M, E, R> rules;
  private final C config;
  private final String seed;
  private final int capacity;
  private final Instant createdAt;
  private final List<PlayerId> players = new ArrayList<>();
  private final Set<PlayerId> left = new HashSet<>();
  private final Set<PlayerId> disconnected = new HashSet<>();
  private final List<M> moves = new ArrayList<>();
  private final ReentrantLock lock = new ReentrantLock();
  private @Nullable S state;
  private final AtomicLong seq = new AtomicLong();
  private Instant turnStartedAt;
  private Instant lastHumanMoveAt;
  private @Nullable Instant finishedAt;
  private @Nullable Outcome outcome;

  private LiveMatch(
      UUID id, String code, GameRules<C, S, M, E, R> rules, C config, String seed, Instant now) {
    this.id = id;
    this.code = code;
    this.rules = rules;
    this.config = config;
    this.seed = seed;
    this.capacity = rules.playerCount(config);
    this.createdAt = now;
    this.turnStartedAt = now;
    this.lastHumanMoveAt = now;
  }

  /** Creates a room for a game whose house rules arrive as JSON from the client. */
  public static <C, S, M, E, R> LiveMatch<C, S, M, E, R> create(
      UUID id,
      String code,
      GameRules<C, S, M, E, R> rules,
      JsonNode configJson,
      JsonMapper json,
      Instant now) {
    C config;
    try {
      // Strict at the protocol boundary: unknown, missing, null or coerced house rules are
      // rejected, exactly like the TypeScript validator (rules-spec/ludo/invalid-configs.json).
      config = STRICT_CONFIG.readerFor(rules.types().config()).readValue(configJson);
    } catch (JacksonException e) {
      throw new ProtocolException(Code.INVALID_CONFIG, invalidConfigReason(e));
    }
    return new LiveMatch<>(id, code, rules, config, Rng.newSeed(), now);
  }

  public ReentrantLock lock() {
    return lock;
  }

  public UUID id() {
    return id;
  }

  public String code() {
    return code;
  }

  public String gameId() {
    return rules.id();
  }

  public List<PlayerId> players() {
    return List.copyOf(players);
  }

  public long seq() {
    return seq.get();
  }

  public boolean isStarted() {
    return state != null;
  }

  public boolean isOver() {
    S current = state;
    return finishedAt != null || (current != null && rules.isTerminal(current));
  }

  public @Nullable Instant finishedAt() {
    return finishedAt;
  }

  public @Nullable Outcome outcome() {
    return outcome;
  }

  /** Seats a player (idempotent for a seated player) and starts the match when full. */
  public int join(PlayerId player, Instant now) {
    int seat = players.indexOf(player);
    if (seat >= 0) {
      left.remove(player); // coming back after "leave"
      return seat;
    }
    if (players.size() >= capacity || isStarted()) {
      throw new ProtocolException(Code.ROOM_FULL, "the room is full");
    }
    players.add(player);
    if (players.size() == capacity) {
      state = rules.initialState(config, seed);
      seq.set(1);
      turnStartedAt = now;
      lastHumanMoveAt = now;
    }
    return players.size() - 1;
  }

  /**
   * A player leaves. Before the start their seat is freed; afterwards the seat stays and the server
   * plays it automatically so the others can finish (FR-08).
   */
  public void leave(PlayerId player) {
    seatOf(player);
    if (isStarted()) {
      left.add(player);
    } else {
      players.remove(player);
    }
  }

  public boolean isEmpty() {
    return players.isEmpty();
  }

  /** Every seated player has left: nobody is playing any more. */
  public boolean everyoneLeft() {
    return isStarted() && left.containsAll(players);
  }

  /** The seat of a player in this match. */
  public int seatOf(PlayerId player) {
    int seat = players.indexOf(player);
    if (seat < 0) {
      throw new ProtocolException(Code.NOT_IN_MATCH, "you are not in this match");
    }
    return seat;
  }

  /**
   * Validates a player's move and computes its result without applying it.
   *
   * @param expectedSeq the {@code seq} of the last update the client saw (replay protection)
   */
  public Pending prepareMove(
      PlayerId player, JsonNode moveJson, long expectedSeq, JsonMapper json) {
    int seat = seatOf(player);
    S current = requireRunning();
    if (expectedSeq != seq.get()) {
      throw new ProtocolException(
          Code.STALE_SEQ, "expected seq " + seq.get() + " but got " + expectedSeq);
    }
    M move = parseMove(moveJson, json);
    if (!rules.legalMoves(current, seat).contains(move)) {
      throw new ProtocolException(Code.ILLEGAL_MOVE, "that move is not allowed now");
    }
    return new Pending(move, rules.apply(current, move), false);
  }

  /** The move the server plays for an absent player: their first legal move. */
  public Pending prepareAutomaticMove() {
    S current = requireRunning();
    M move = rules.legalMoves(current, currentSeat(current)).get(0);
    return new Pending(move, rules.apply(current, move), true);
  }

  /** Applies a prepared move; call only after the move was persisted. */
  public void commit(Pending pending, Instant now) {
    state = pending.applied.state();
    moves.add(pending.move);
    seq.incrementAndGet();
    turnStartedAt = now;
    if (!pending.automatic) {
      lastHumanMoveAt = now;
    }
    if (rules.isTerminal(pending.applied.state())) {
      finish(Outcome.COMPLETED, now);
    }
  }

  /** Ends the match because nobody plays it any more. */
  public void abandon(Instant now) {
    finish(Outcome.ABANDONED, now);
  }

  /**
   * Whether the current player's time is up: immediately if they left, after {@code
   * disconnectedTimeout} if their connection dropped, otherwise after {@code turnTimeout}.
   */
  public boolean turnExpired(Instant now, Duration turnTimeout, Duration disconnectedTimeout) {
    S current = state;
    if (current == null || isOver()) {
      return false;
    }
    PlayerId player = players.get(currentSeat(current));
    if (left.contains(player)) {
      return true;
    }
    Duration limit = disconnected.contains(player) ? disconnectedTimeout : turnTimeout;
    return !now.isBefore(turnStartedAt.plus(limit));
  }

  /** Tracks whether a seated player currently has a live connection. */
  public void setConnected(PlayerId player, boolean connected) {
    if (!players.contains(player)) {
      return;
    }
    if (connected) {
      disconnected.remove(player);
    } else {
      disconnected.add(player);
    }
  }

  public boolean hasLeft(PlayerId player) {
    return left.contains(player);
  }

  public boolean isSeated(PlayerId player) {
    return players.contains(player);
  }

  /** No human has moved for {@code limit}: only automatic moves keep the match going. */
  public boolean idleSince(Instant now, Duration limit) {
    return isStarted() && !isOver() && !now.isBefore(lastHumanMoveAt.plus(limit));
  }

  /** The room has waited for players longer than {@code limit}. */
  public boolean waitingSince(Instant now, Duration limit) {
    return !isStarted() && !now.isBefore(createdAt.plus(limit));
  }

  /** What a seat sees: public state, the events just applied and its own legal moves. */
  public ObjectNode viewFor(int seat, List<E> events, JsonMapper json) {
    S current = state;
    ObjectNode view = json.createObjectNode();
    view.put("matchId", id.toString());
    view.put("code", code);
    view.put("you", seat);
    view.put("players", players.size());
    view.put("capacity", capacity);
    view.put("seq", seq.get());
    if (current == null) {
      return view;
    }
    ObjectNode publicState = json.valueToTree(current);
    publicState.remove("rng"); // the seed stays secret while the match runs
    view.set("state", publicState);
    view.set("events", listToTree(events, rules.types().event(), json));
    boolean over = isOver();
    List<M> legal = over ? List.of() : rules.legalMoves(current, seat);
    view.set("legal", listToTree(legal, rules.types().move(), json));
    view.set("left", json.valueToTree(seatsWhoLeft()));
    view.put("over", over);
    if (over) {
      view.put("seed", seed); // revealed afterwards so anyone can verify the dice
      view.put("outcome", String.valueOf(outcome));
    }
    return view;
  }

  /** Everything needed to rebuild the match: seed, config and move log (plus a pending move). */
  public String snapshotJson(@Nullable Pending pending, JsonMapper json) {
    List<M> log = new ArrayList<>(moves);
    if (pending != null) {
      log.add(pending.move);
    }
    ObjectNode snapshot = json.createObjectNode();
    snapshot.put("matchId", id.toString());
    snapshot.put("game", rules.id());
    snapshot.put("seed", seed);
    snapshot.put("seq", pending == null ? seq.get() : seq.get() + 1);
    snapshot.put("config", configJson(json));
    snapshot.put(
        "moves", json.writerFor(listType(rules.types().move(), json)).writeValueAsString(log));
    snapshot.set("players", json.valueToTree(players.stream().map(PlayerId::toString).toList()));
    return json.writeValueAsString(snapshot);
  }

  public String seed() {
    return seed;
  }

  public String configJson(JsonMapper json) {
    return json.writeValueAsString(config);
  }

  public String movesJson(JsonMapper json) {
    return json.writerFor(listType(rules.types().move(), json)).writeValueAsString(moves);
  }

  /** Seats in finishing order for a completed match; empty if abandoned or still running. */
  public List<Integer> ranking(JsonMapper json) {
    S current = state;
    if (current == null || !rules.isTerminal(current)) {
      return List.of();
    }
    JsonNode result = json.valueToTree(rules.result(current));
    JsonNode ranking = result.get("ranking");
    return ranking == null ? List.of() : ranking.valueStream().map(JsonNode::asInt).toList();
  }

  private void finish(Outcome how, Instant now) {
    if (finishedAt == null) {
      finishedAt = now;
      outcome = how;
    }
  }

  private S requireRunning() {
    S current = state;
    if (current == null) {
      throw new ProtocolException(Code.NOT_STARTED, "waiting for players");
    }
    if (isOver()) {
      throw new ProtocolException(Code.ILLEGAL_MOVE, "the match is over");
    }
    return current;
  }

  /** The seat whose turn it is: the one seat with legal moves (game-agnostic). */
  private int currentSeat(S current) {
    return IntStream.range(0, players.size())
        .filter(seat -> !rules.legalMoves(current, seat).isEmpty())
        .findFirst()
        .orElseThrow(() -> new IllegalStateException("no player can move in a running match"));
  }

  private List<Integer> seatsWhoLeft() {
    return IntStream.range(0, players.size())
        .filter(seat -> left.contains(players.get(seat)))
        .boxed()
        .toList();
  }

  private M parseMove(JsonNode moveJson, JsonMapper json) {
    try {
      return json.treeToValue(moveJson, rules.types().move());
    } catch (JacksonException e) {
      throw new ProtocolException(Code.BAD_REQUEST, "unreadable move");
    }
  }

  private static JavaType listType(Class<?> element, JsonMapper json) {
    return json.getTypeFactory().constructCollectionType(List.class, element);
  }

  /** Lists are written with their element type so polymorphic "type" ids are kept. */
  private static JsonNode listToTree(List<?> items, Class<?> element, JsonMapper json) {
    return json.readTree(json.writerFor(listType(element, json)).writeValueAsString(items));
  }

  /** Only our own validation messages reach clients, never Jackson internals. */
  private static String invalidConfigReason(Throwable e) {
    for (Throwable cause = e; cause != null; cause = cause.getCause()) {
      if (cause instanceof InvalidConfigException invalid) {
        return "invalid house rules: " + invalid.getMessage();
      }
    }
    return "invalid house rules";
  }
}
