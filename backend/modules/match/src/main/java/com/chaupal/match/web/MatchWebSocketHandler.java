package com.chaupal.match.web;

import com.chaupal.identity.CurrentPlayer;
import com.chaupal.identity.PlayerId;
import com.chaupal.match.live.Envelope;
import com.chaupal.match.live.MatchService;
import com.chaupal.match.live.ProtocolException;
import com.chaupal.match.live.ProtocolException.Code;
import java.security.Principal;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.JsonNodeFactory;

/**
 * Routes protocol messages to {@link MatchService} (docs/api/asyncapi.yaml). The HTTP upgrade is
 * authenticated by the JWT filter chain, so every session has a player principal.
 */
class MatchWebSocketHandler extends TextWebSocketHandler {

  private final MatchService matches;
  private final PlayerConnections connections;
  private final JsonMapper json;

  MatchWebSocketHandler(MatchService matches, PlayerConnections connections, JsonMapper json) {
    this.matches = matches;
    this.connections = connections;
    this.json = json;
  }

  @Override
  public void afterConnectionEstablished(WebSocketSession session) throws Exception {
    PlayerId player = playerOf(session);
    if (player == null) {
      session.close(CloseStatus.POLICY_VIOLATION.withReason("authentication required"));
      return;
    }
    connections.connected(player, session);
  }

  @Override
  public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
    PlayerId player = playerOf(session);
    if (player != null) {
      connections.disconnected(player, session);
    }
  }

  @Override
  protected void handleTextMessage(WebSocketSession session, TextMessage message) {
    PlayerId player = playerOf(session);
    if (player == null) {
      return;
    }
    try {
      dispatch(player, json.readValue(message.getPayload(), Envelope.class));
    } catch (ProtocolException e) {
      connections.send(player, Envelope.error(e));
    } catch (JacksonException | IllegalArgumentException e) {
      connections.send(
          player, Envelope.error(new ProtocolException(Code.BAD_REQUEST, "bad message")));
    }
  }

  private void dispatch(PlayerId player, Envelope in) {
    if (in.version() != Envelope.VERSION) {
      throw new ProtocolException(Code.BAD_REQUEST, "unsupported version " + in.version());
    }
    JsonNode payload = in.payload();
    switch (in.type()) {
      case Envelope.ROOM_CREATE ->
          matches.createRoom(player, text(payload, "game"), required(payload, "config"));
      case Envelope.ROOM_JOIN -> matches.joinRoom(player, text(payload, "code"));
      case Envelope.MATCH_MOVE ->
          matches.move(player, matchId(in), required(payload, "move"), required(in.seq()));
      case Envelope.MATCH_RESUME -> matches.resume(player, matchId(in));
      case Envelope.PING ->
          connections.send(
              player,
              Envelope.of(Envelope.PONG, null, null, JsonNodeFactory.instance.objectNode()));
      default -> throw new ProtocolException(Code.BAD_REQUEST, "unknown type " + in.type());
    }
  }

  private static @Nullable PlayerId playerOf(WebSocketSession session) {
    Principal principal = session.getPrincipal();
    if (principal == null) {
      return null;
    }
    try {
      return CurrentPlayer.of(principal);
    } catch (IllegalArgumentException e) {
      return null;
    }
  }

  private static UUID matchId(Envelope in) {
    String id = in.matchId();
    if (id == null) {
      throw new ProtocolException(Code.BAD_REQUEST, "matchId is required");
    }
    return UUID.fromString(id);
  }

  private static JsonNode required(@Nullable JsonNode payload, String field) {
    JsonNode value = payload == null ? null : payload.get(field);
    if (value == null || value.isNull()) {
      throw new ProtocolException(Code.BAD_REQUEST, field + " is required");
    }
    return value;
  }

  private static long required(@Nullable Long seq) {
    if (seq == null) {
      throw new ProtocolException(Code.BAD_REQUEST, "seq is required");
    }
    return seq;
  }

  private static String text(@Nullable JsonNode payload, String field) {
    JsonNode value = required(payload, field);
    if (!value.isString() || value.asString().length() > 64) {
      throw new ProtocolException(Code.BAD_REQUEST, field + " must be a short string");
    }
    return value.asString();
  }
}
