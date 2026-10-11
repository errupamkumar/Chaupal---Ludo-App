package com.chaupal.match.live;

import org.jspecify.annotations.Nullable;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.JsonNodeFactory;

/**
 * Versioned WebSocket message envelope (build prompt §3, docs/api/asyncapi.yaml). The payload is a
 * JSON tree so the codec can later switch to Protobuf without touching game logic.
 */
public record Envelope(
    @Nullable String type,
    int version,
    @Nullable String matchId,
    @Nullable Long seq,
    @Nullable String traceId,
    JsonNode payload) {

  public static final int VERSION = 1;

  /** Client → server. */
  public static final String ROOM_CREATE = "room.create";

  public static final String ROOM_JOIN = "room.join";
  public static final String ROOM_LEAVE = "room.leave";
  public static final String MATCH_MOVE = "match.move";
  public static final String MATCH_RESUME = "match.resume";
  public static final String MATCH_REACT = "match.react";
  public static final String QUEUE_JOIN = "queue.join";
  public static final String QUEUE_LEAVE = "queue.leave";
  public static final String PING = "ping";

  /** Server → client. */
  public static final String ROOM_CREATED = "room.created";

  public static final String MATCH_UPDATE = "match.update";
  public static final String MATCH_REACTION = "match.reaction";
  public static final String QUEUE_WAITING = "queue.waiting";
  public static final String PONG = "pong";
  public static final String ERROR = "error";

  public static Envelope of(
      String type, @Nullable String matchId, @Nullable Long seq, JsonNode payload) {
    return new Envelope(type, VERSION, matchId, seq, null, payload);
  }

  public static Envelope error(ProtocolException e) {
    var payload = JsonNodeFactory.instance.objectNode();
    payload.put("code", e.code().name());
    payload.put("message", e.getMessage());
    return of(ERROR, null, null, payload);
  }
}
