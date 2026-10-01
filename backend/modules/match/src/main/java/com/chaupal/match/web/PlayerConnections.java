package com.chaupal.match.web;

import com.chaupal.identity.PlayerId;
import com.chaupal.match.live.Envelope;
import com.chaupal.match.live.MatchOutbound;
import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import tools.jackson.databind.json.JsonMapper;

/**
 * One live connection per player on this node. A new connection replaces the old one (the player
 * reconnected); sends are thread-safe through {@link ConcurrentWebSocketSessionDecorator}.
 */
class PlayerConnections implements MatchOutbound {

  private static final Logger log = LoggerFactory.getLogger(PlayerConnections.class);
  private static final int SEND_TIME_LIMIT_MS = 5_000;
  private static final int BUFFER_LIMIT_BYTES = 256 * 1024;

  private final Map<PlayerId, WebSocketSession> sessions = new ConcurrentHashMap<>();
  private final JsonMapper json;

  PlayerConnections(JsonMapper json) {
    this.json = json;
  }

  void connected(PlayerId player, WebSocketSession session) {
    WebSocketSession decorated =
        new ConcurrentWebSocketSessionDecorator(session, SEND_TIME_LIMIT_MS, BUFFER_LIMIT_BYTES);
    WebSocketSession previous = sessions.put(player, decorated);
    if (previous != null && previous.isOpen()) {
      closeQuietly(
          previous, CloseStatus.POLICY_VIOLATION.withReason("replaced by a new connection"));
    }
  }

  /** Forgets a closed session; true if it was the player's live one (they are now offline). */
  boolean disconnected(PlayerId player, WebSocketSession session) {
    boolean[] removed = {false};
    sessions.computeIfPresent(
        player,
        (id, current) -> {
          if (sameSession(current, session)) {
            removed[0] = true;
            return null;
          }
          return current;
        });
    return removed[0];
  }

  int count() {
    return sessions.size();
  }

  @Override
  public void send(PlayerId player, Envelope envelope) {
    WebSocketSession session = sessions.get(player);
    if (session == null || !session.isOpen()) {
      return;
    }
    try {
      session.sendMessage(new TextMessage(json.writeValueAsString(envelope)));
    } catch (IOException | IllegalStateException e) {
      log.warn("dropping message type={} to an unreachable player", envelope.type());
    }
  }

  private static boolean sameSession(WebSocketSession current, WebSocketSession closed) {
    return current.getId().equals(closed.getId());
  }

  private static void closeQuietly(WebSocketSession session, CloseStatus status) {
    try {
      session.close(status);
    } catch (IOException e) {
      log.debug("closing a replaced session failed", e);
    }
  }
}
