package com.chaupal.match.live;

import com.chaupal.identity.PlayerId;
import com.chaupal.match.live.ProtocolException.Code;
import com.chaupal.rules.GameRules;
import com.chaupal.rules.GameRules.Applied;
import com.chaupal.rules.Rng;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.ReentrantLock;
import org.jspecify.annotations.Nullable;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JavaType;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * One online match, authoritative on the server (CR-8): the seed never leaves the server before the
 * match ends, every move is checked against {@code legalMoves} and the expected sequence number,
 * and dice come only from the server-side RNG. Not thread-safe by itself: callers hold {@link
 * #lock()}.
 */
public final class LiveMatch<C, S, M, E, R> {

  private final UUID id;
  private final String code;
  private final GameRules<C, S, M, E, R> rules;
  private final C config;
  private final String seed;
  private final int capacity;
  private final List<PlayerId> players = new ArrayList<>();
  private final List<M> moves = new ArrayList<>();
  private final ReentrantLock lock = new ReentrantLock();
  private @Nullable S state;
  private final AtomicLong seq = new AtomicLong();

  private LiveMatch(UUID id, String code, GameRules<C, S, M, E, R> rules, C config, String seed) {
    this.id = id;
    this.code = code;
    this.rules = rules;
    this.config = config;
    this.seed = seed;
    this.capacity = rules.playerCount(config);
  }

  /** Creates a room for a game whose house rules arrive as JSON from the client. */
  public static <C, S, M, E, R> LiveMatch<C, S, M, E, R> create(
      UUID id, String code, GameRules<C, S, M, E, R> rules, JsonNode configJson, JsonMapper json) {
    C config;
    try {
      config = json.treeToValue(configJson, rules.types().config());
    } catch (JacksonException e) {
      throw new ProtocolException(Code.INVALID_CONFIG, "invalid house rules: " + rootMessage(e));
    }
    return new LiveMatch<>(id, code, rules, config, Rng.newSeed());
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

  public List<PlayerId> players() {
    return List.copyOf(players);
  }

  public boolean isStarted() {
    return state != null;
  }

  public boolean isOver() {
    return state != null && rules.isTerminal(state);
  }

  public long seq() {
    return seq.get();
  }

  /** Seats a player (idempotent for a player already seated) and starts the match when full. */
  public int join(PlayerId player) {
    int seat = players.indexOf(player);
    if (seat >= 0) {
      return seat;
    }
    if (players.size() >= capacity) {
      throw new ProtocolException(Code.ROOM_FULL, "the room is full");
    }
    players.add(player);
    if (players.size() == capacity) {
      state = rules.initialState(config, seed);
      seq.set(1);
    }
    return players.size() - 1;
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
   * Applies a player's move if it is legal for them now and they saw the latest state.
   *
   * @param expectedSeq the {@code seq} of the last update the client saw (replay protection)
   */
  public List<E> move(PlayerId player, JsonNode moveJson, long expectedSeq, JsonMapper json) {
    int seat = seatOf(player);
    S current = state;
    if (current == null) {
      throw new ProtocolException(Code.NOT_STARTED, "waiting for players");
    }
    if (expectedSeq != seq.get()) {
      throw new ProtocolException(
          Code.STALE_SEQ, "expected seq " + seq.get() + " but got " + expectedSeq);
    }
    M move = parseMove(moveJson, json);
    if (!rules.legalMoves(current, seat).contains(move)) {
      throw new ProtocolException(Code.ILLEGAL_MOVE, "that move is not allowed now");
    }
    Applied<S, E> applied = rules.apply(current, move);
    state = applied.state();
    moves.add(move);
    seq.incrementAndGet();
    return applied.events();
  }

  /** What a seat sees: public state (seed hidden), the events just applied and its legal moves. */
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
    view.set("legal", listToTree(rules.legalMoves(current, seat), rules.types().move(), json));
    view.put("over", rules.isTerminal(current));
    return view;
  }

  /** Data for the {@code MatchFinished} record. */
  public String seed() {
    return seed;
  }

  public String gameId() {
    return rules.id();
  }

  public String configJson(JsonMapper json) {
    return json.writeValueAsString(config);
  }

  public String movesJson(JsonMapper json) {
    return json.writerFor(listType(rules.types().move(), json)).writeValueAsString(moves);
  }

  public List<Integer> ranking(JsonMapper json) {
    S current = state;
    if (current == null || !rules.isTerminal(current)) {
      return List.of();
    }
    JsonNode result = json.valueToTree(rules.result(current));
    JsonNode ranking = result.get("ranking");
    return ranking == null ? List.of() : ranking.valueStream().map(JsonNode::asInt).toList();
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

  private static String rootMessage(Throwable e) {
    Throwable root = e;
    while (root.getCause() != null) { // getCause() is null for self-causes
      root = root.getCause();
    }
    return String.valueOf(root.getMessage());
  }
}
