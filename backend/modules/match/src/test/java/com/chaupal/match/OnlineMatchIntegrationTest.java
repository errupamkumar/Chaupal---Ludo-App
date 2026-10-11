package com.chaupal.match;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import com.chaupal.identity.token.AuthService;
import com.chaupal.platform.testing.InfrastructureContainers;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** Two real WebSocket clients play an online match through the server (FR-07, CR-8). */
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
      "chaupal.roles=realtime",
      "management.server.port=0",
      // test bots play far faster than people; the default limits are tested separately
      "chaupal.match.message-burst=10000",
      "chaupal.match.messages-per-second=10000"
    })
@Import(InfrastructureContainers.class)
@Tag("FR-07")
@Tag("CR-8")
class OnlineMatchIntegrationTest {

  /** One token each so a full match takes about a hundred moves. */
  private static final Map<String, Object> ONE_TOKEN_DUEL =
      Map.of(
          "players",
          2,
          "tokensPerPlayer",
          1,
          "entryRolls",
          List.of(6),
          "extraTurnOnSix",
          true,
          "forfeitAfterConsecutiveSixes",
          3,
          "extraTurnOnCapture",
          true,
          "extraTurnOnHome",
          true,
          "safeSquares",
          List.of(0, 8, 13, 21, 26, 34, 39, 47),
          "endCondition",
          "firstFinisher",
          "teams",
          false);

  @DynamicPropertySource
  static void secret(DynamicPropertyRegistry registry) {
    byte[] key = new byte[48];
    new SecureRandom().nextBytes(key);
    registry.add("chaupal.identity.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
  }

  @LocalServerPort private int port;
  @Autowired private AuthService auth;
  @Autowired private JdbcTemplate jdbc;

  private TestPlayer guest() throws Exception {
    return TestPlayer.connect(port, auth.signInAsGuest().accessToken());
  }

  private static ObjectNode payload(Map<String, ?> values) {
    return TestPlayer.JSON.valueToTree(values);
  }

  private record Room(String code, String matchId) {}

  private static Room createRoom(TestPlayer host) throws Exception {
    host.send("room.create", null, null, payload(Map.of("game", "ludo", "config", ONE_TOKEN_DUEL)));
    JsonNode created = host.awaitType("room.created");
    return new Room(
        created.path("payload").path("code").asString(), created.path("matchId").asString());
  }

  @Test
  void twoPlayersPlayAFullMatchAndItIsRecordedForReplay() throws Exception {
    try (TestPlayer host = guest();
        TestPlayer friend = guest()) {
      Room room = createRoom(host);
      assertThat(room.code()).matches("\\d{6}");

      friend.send("room.join", null, null, payload(Map.of("code", room.code())));
      JsonNode start = friend.awaitType("match.update");
      assertThat(start.path("payload").path("state").has("rng")).as("seed is hidden").isFalse();

      playUntilOver(host, friend);

      await()
          .atMost(Duration.ofSeconds(10))
          .untilAsserted(
              () ->
                  assertThat(
                          jdbc.queryForObject(
                              "select count(*) from match.match_records where match_id = ?::uuid",
                              Integer.class,
                              room.matchId()))
                      .isEqualTo(1));
      String seed =
          jdbc.queryForObject(
              "select seed from match.match_records where match_id = ?::uuid",
              String.class,
              room.matchId());
      assertThat(seed).matches("[0-9a-f]{64}");
    }
  }

  /** Each client plays its first legal move whenever an update says it may act. */
  private static void playUntilOver(TestPlayer... players) throws Exception {
    boolean[] over = new boolean[players.length];
    int guard = 0;
    while (!(over[0] && over[1]) && guard++ < 5_000) {
      for (int i = 0; i < players.length; i++) {
        if (over[i]) {
          continue;
        }
        JsonNode update = players[i].awaitType("match.update");
        JsonNode body = update.path("payload");
        if (body.path("over").asBoolean()) {
          over[i] = true;
        } else if (!body.path("legal").isEmpty()) {
          players[i].send(
              "match.move",
              body.path("matchId").asString(),
              body.path("seq").asLong(),
              payload(Map.of("move", body.path("legal").get(0))));
        }
      }
    }
    assertThat(over).containsOnly(true);
  }

  @Test
  void rejectsStaleDuplicateAndOutOfTurnMoves() throws Exception {
    try (TestPlayer host = guest();
        TestPlayer friend = guest()) {
      Room room = createRoom(host);
      friend.send("room.join", null, null, payload(Map.of("code", room.code())));
      JsonNode hostView = host.awaitType("match.update").path("payload");
      friend.awaitType("match.update");
      long seq = hostView.path("seq").asLong();
      ObjectNode roll = payload(Map.of("move", Map.of("type", "roll")));

      friend.send("match.move", room.matchId(), seq, roll); // not friend's turn
      assertThat(friend.awaitType("error").path("payload").path("code").asString())
          .isEqualTo("ILLEGAL_MOVE");

      host.send("match.move", room.matchId(), seq, roll);
      host.awaitType("match.update");
      host.send("match.move", room.matchId(), seq, roll); // duplicate / replay of the same seq
      assertThat(host.awaitType("error").path("payload").path("code").asString())
          .isEqualTo("STALE_SEQ");
    }
  }

  @Test
  void handlesUnknownRoomsFullRoomsBadMessagesAndResume() throws Exception {
    try (TestPlayer host = guest();
        TestPlayer friend = guest();
        TestPlayer third = guest()) {
      third.send("room.join", null, null, payload(Map.of("code", "000000")));
      assertThat(errorCode(third)).isIn("ROOM_NOT_FOUND");

      Room room = createRoom(host);
      friend.send("room.join", null, null, payload(Map.of("code", room.code())));
      friend.awaitType("match.update");
      // A full room frees its code at once, so the code no longer finds anything.
      third.send("room.join", null, null, payload(Map.of("code", room.code())));
      assertThat(errorCode(third)).isEqualTo("ROOM_NOT_FOUND");

      third.sendRaw("{not json");
      assertThat(errorCode(third)).isEqualTo("BAD_REQUEST");
      host.send("room.create", null, null, payload(Map.of("game", "chess", "config", Map.of())));
      assertThat(errorCode(host)).isEqualTo("UNKNOWN_GAME");
      host.send(
          "room.create",
          null,
          null,
          payload(Map.of("game", "ludo", "config", Map.of("players", 9))));
      assertThat(errorCode(host)).isEqualTo("INVALID_CONFIG");

      friend.send("match.resume", room.matchId(), null, payload(Map.of()));
      JsonNode resumed = friend.awaitType("match.update").path("payload");
      assertThat(resumed.path("you").asInt()).isEqualTo(1);
      assertThat(resumed.path("events")).isEmpty();
      third.send("match.resume", room.matchId(), null, payload(Map.of()));
      assertThat(errorCode(third)).isEqualTo("NOT_IN_MATCH");

      host.send("ping", null, null, payload(Map.of()));
      host.awaitType("pong");
    }
  }

  private static String errorCode(TestPlayer player) throws InterruptedException {
    return player.awaitType("error").path("payload").path("code").asString();
  }

  @Test
  void rejectsMalformedEnvelopes() throws Exception {
    try (TestPlayer player = guest()) {
      player.sendRaw("{\"type\":\"ping\",\"version\":2,\"payload\":{}}");
      assertThat(errorCode(player)).isEqualTo("BAD_REQUEST");
      player.sendRaw("{\"type\":\"dance\",\"version\":1,\"payload\":{}}");
      assertThat(errorCode(player)).isEqualTo("BAD_REQUEST");
      player.sendRaw("{\"type\":\"match.move\",\"version\":1,\"payload\":{}}");
      assertThat(errorCode(player)).isEqualTo("BAD_REQUEST"); // no matchId
      player.sendRaw(
          "{\"type\":\"match.move\",\"version\":1,\"matchId\":\""
              + java.util.UUID.randomUUID()
              + "\",\"payload\":{\"move\":{\"type\":\"roll\"}}}");
      assertThat(errorCode(player)).isEqualTo("BAD_REQUEST"); // no seq
      player.send("room.join", null, null, payload(Map.of("code", 123456)));
      assertThat(errorCode(player)).isEqualTo("BAD_REQUEST"); // code must be a string
      player.send("room.join", null, null, payload(Map.of()));
      assertThat(errorCode(player)).isEqualTo("BAD_REQUEST"); // code missing
    }
  }

  @Test
  void aNewConnectionReplacesThePlayersOldOne() throws Exception {
    String token = auth.signInAsGuest().accessToken();
    try (TestPlayer first = TestPlayer.connect(port, token);
        TestPlayer second = TestPlayer.connect(port, token)) {
      await().atMost(Duration.ofSeconds(5)).until(() -> !first.isOpen());
      second.send("ping", null, null, payload(Map.of()));
      second.awaitType("pong");
    }
  }

  @Test
  void leavingHandsTheSeatToAutomaticPlayAndTheMatchContinues() throws Exception {
    try (TestPlayer host = guest();
        TestPlayer friend = guest()) {
      Room room = createRoom(host);
      friend.send("room.join", null, null, payload(Map.of("code", room.code())));
      friend.awaitType("match.update");
      host.awaitType("match.update");

      host.send("room.leave", room.matchId(), null, payload(Map.of()));
      // The host's turns are now played by the server; the friend keeps receiving updates.
      JsonNode update = friend.await(m -> m.path("payload").path("left").toString().contains("0"));
      assertThat(update.path("payload").path("left").get(0).asInt()).isZero();
    }
  }

  @Test
  void refusesConnectionsWithoutAValidAccessToken() {
    assertThatThrownBy(() -> TestPlayer.connect(port, "forged.token.value")).isNotNull();
  }
}
