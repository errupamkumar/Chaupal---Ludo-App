package com.chaupal.match;

import java.io.IOException;
import java.net.URI;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** A WebSocket test client speaking the v1 match protocol. */
final class TestPlayer implements AutoCloseable {

  static final JsonMapper JSON = JsonMapper.builder().build();
  private static final Duration TIMEOUT = Duration.ofSeconds(10);

  private final BlockingQueue<JsonNode> inbox = new LinkedBlockingQueue<>();
  private final List<JsonNode> seen = new ArrayList<>();
  private final WebSocketSession session;

  private TestPlayer(WebSocketSession session) {
    this.session = session;
  }

  static TestPlayer connect(int port, String accessToken) throws Exception {
    BlockingQueue<JsonNode> queue = new LinkedBlockingQueue<>();
    WebSocketHttpHeaders headers = new WebSocketHttpHeaders();
    headers.setBearerAuth(accessToken);
    TextWebSocketHandler handler =
        new TextWebSocketHandler() {
          @Override
          protected void handleTextMessage(WebSocketSession s, TextMessage message) {
            queue.add(JSON.readTree(message.getPayload()));
          }
        };
    WebSocketSession session =
        new StandardWebSocketClient()
            .execute(handler, headers, URI.create("ws://localhost:" + port + "/ws/v1"))
            .get(TIMEOUT.toSeconds(), TimeUnit.SECONDS);
    TestPlayer player = new TestPlayer(session);
    player.inbox.addAll(queue);
    // Route further messages straight into this player's inbox.
    Thread.ofVirtual().start(() -> drain(queue, player.inbox));
    return player;
  }

  private static void drain(BlockingQueue<JsonNode> from, BlockingQueue<JsonNode> to) {
    try {
      while (true) {
        to.add(from.take());
      }
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
  }

  void send(String type, String matchId, Long seq, ObjectNode payload) throws Exception {
    ObjectNode envelope = JSON.createObjectNode();
    envelope.put("type", type);
    envelope.put("version", 1);
    if (matchId != null) {
      envelope.put("matchId", matchId);
    }
    if (seq != null) {
      envelope.put("seq", seq);
    }
    envelope.set("payload", payload);
    session.sendMessage(new TextMessage(JSON.writeValueAsString(envelope)));
  }

  void sendRaw(String text) throws Exception {
    session.sendMessage(new TextMessage(text));
  }

  /** Waits for the next message matching the predicate, keeping earlier ones in {@link #seen}. */
  JsonNode await(Predicate<JsonNode> matcher) throws InterruptedException {
    long deadline = System.nanoTime() + TIMEOUT.toNanos();
    while (System.nanoTime() < deadline) {
      JsonNode message = inbox.poll(100, TimeUnit.MILLISECONDS);
      if (message != null) {
        seen.add(message);
        if (matcher.test(message)) {
          return message;
        }
      }
    }
    throw new AssertionError("timed out; messages seen: " + seen);
  }

  JsonNode awaitType(String type) throws InterruptedException {
    return await(m -> type.equals(m.path("type").asString()));
  }

  boolean isOpen() {
    return session.isOpen();
  }

  @Override
  public void close() throws IOException {
    session.close();
  }
}
