package com.chaupal.match.web;

import com.chaupal.identity.CurrentPlayer;
import com.chaupal.identity.PlayerId;
import com.chaupal.match.live.Envelope;
import com.chaupal.match.live.MatchService;
import com.chaupal.match.live.MatchSettings;
import com.chaupal.match.live.ProtocolException;
import com.chaupal.match.live.ProtocolException.Code;
import com.chaupal.match.live.SeatProfile;
import com.chaupal.platform.ratelimit.TokenBucket;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.security.Principal;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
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
 * authenticated by the JWT filter chain; each message is rate-limited per connection, and a
 * connection whose access token has expired is closed so the client reconnects with a fresh one.
 */
class MatchWebSocketHandler extends TextWebSocketHandler {

  private static final Logger log = LoggerFactory.getLogger(MatchWebSocketHandler.class);
  static final CloseStatus TOKEN_EXPIRED = CloseStatus.POLICY_VIOLATION.withReason("token expired");

  private final MatchService matches;
  private final PlayerConnections connections;
  private final JsonMapper json;
  private final MatchSettings settings;
  private final Clock clock;
  private final Map<String, TokenBucket> buckets = new ConcurrentHashMap<>();

  MatchWebSocketHandler(
      MatchService matches,
      PlayerConnections connections,
      JsonMapper json,
      MatchSettings settings,
      Clock clock) {
    this.matches = matches;
    this.connections = connections;
    this.json = json;
    this.settings = settings;
    this.clock = clock;
  }

  @Override
  public void afterConnectionEstablished(WebSocketSession session) throws Exception {
    PlayerId player = playerOf(session);
    if (player == null) {
      session.close(CloseStatus.POLICY_VIOLATION.withReason("authentication required"));
      return;
    }
    buckets.put(
        session.getId(),
        new TokenBucket(settings.messageBurst(), settings.messagesPerSecond(), clock));
    connections.connected(player, session);
    matches.connectionChanged(player, true);
  }

  @Override
  public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
    buckets.remove(session.getId());
    PlayerId player = playerOf(session);
    if (player != null) {
      if (connections.disconnected(player, session)) {
        matches.connectionChanged(player, false);
      }
    }
  }

  @Override
  protected void handleTextMessage(WebSocketSession session, TextMessage message)
      throws IOException {
    PlayerId player = playerOf(session);
    if (player == null) {
      return;
    }
    if (tokenExpired(session)) {
      session.close(TOKEN_EXPIRED);
      return;
    }
    TokenBucket bucket = buckets.get(session.getId());
    if (bucket != null && !bucket.tryConsume()) {
      connections.send(
          player, Envelope.error(new ProtocolException(Code.RATE_LIMITED, "slow down")));
      return;
    }
    try {
      dispatch(player, json.readValue(message.getPayload(), Envelope.class), addressOf(session));
    } catch (ProtocolException e) {
      connections.send(player, Envelope.error(e));
    } catch (JacksonException | IllegalArgumentException e) {
      connections.send(
          player, Envelope.error(new ProtocolException(Code.BAD_REQUEST, "bad message")));
    } catch (RuntimeException e) {
      log.error("unexpected error while handling a match message", e);
      connections.send(
          player, Envelope.error(new ProtocolException(Code.INTERNAL, "please try again")));
    }
  }

  private void dispatch(PlayerId player, Envelope in, String address) {
    if (in.version() != Envelope.VERSION) {
      throw new ProtocolException(Code.BAD_REQUEST, "unsupported version " + in.version());
    }
    String type = in.type();
    if (type == null) {
      throw new ProtocolException(Code.BAD_REQUEST, "type is required");
    }
    JsonNode payload = in.payload();
    switch (type) {
      case Envelope.ROOM_CREATE ->
          matches.createRoom(
              player, text(payload, "game"), required(payload, "config"), profile(payload));
      case Envelope.ROOM_JOIN ->
          matches.joinRoom(player, text(payload, "code"), address, profile(payload));
      case Envelope.QUEUE_JOIN ->
          matches.joinQueue(player, text(payload, "preset"), profile(payload));
      case Envelope.QUEUE_LEAVE -> matches.leaveQueue(player);
      case Envelope.MATCH_REACT -> matches.react(player, matchId(in), text(payload, "emote"));
      case Envelope.ROOM_LEAVE -> matches.leave(player, matchId(in));
      case Envelope.MATCH_MOVE ->
          matches.move(player, matchId(in), required(payload, "move"), required(in.seq()));
      case Envelope.MATCH_RESUME -> matches.resume(player, matchId(in));
      case Envelope.PING ->
          connections.send(
              player,
              Envelope.of(Envelope.PONG, null, null, JsonNodeFactory.instance.objectNode()));
      default -> throw new ProtocolException(Code.BAD_REQUEST, "unknown type " + type);
    }
  }

  private static String addressOf(WebSocketSession session) {
    InetSocketAddress remote = session.getRemoteAddress();
    return remote == null ? "unknown" : remote.getAddress().getHostAddress();
  }

  private boolean tokenExpired(WebSocketSession session) {
    if (session.getPrincipal() instanceof JwtAuthenticationToken token) {
      Instant expiresAt = token.getToken().getExpiresAt();
      return expiresAt != null && !clock.instant().isBefore(expiresAt);
    }
    return false;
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

  /** The optional {@code profile} of a payload, cleaned (names are visible to strangers). */
  private static SeatProfile profile(@Nullable JsonNode payload) {
    return SeatProfile.fromClient(payload == null ? null : payload.get("profile"));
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
