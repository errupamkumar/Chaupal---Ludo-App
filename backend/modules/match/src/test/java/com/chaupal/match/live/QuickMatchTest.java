package com.chaupal.match.live;

import static com.chaupal.match.live.LiveMatchTest.JSON;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.chaupal.identity.PlayerId;
import com.chaupal.match.MatchFinished;
import com.chaupal.match.live.MatchServiceTest.ManualClock;
import com.chaupal.match.live.ProtocolException.Code;
import com.chaupal.rules.GameRegistry;
import com.chaupal.rules.ludo.LudoRules;
import com.chaupal.rules.snakes.SnakesRules;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.JsonNode;

/** Quick matches with strangers, computer fill-in, reactions and restart recovery. */
@Tag("FR-07")
@Tag("FR-08")
@Tag("FR-12")
class QuickMatchTest {

  record Sent(PlayerId player, Envelope envelope) {}

  private static final MatchSettings SETTINGS =
      new MatchSettings(
          Duration.ofSeconds(30),
          Duration.ofSeconds(10),
          Duration.ofMinutes(30),
          Duration.ofMinutes(10),
          Duration.ofMinutes(2),
          20,
          5,
          3,
          Duration.ofMinutes(5),
          4,
          Duration.ofSeconds(15),
          Duration.ofMillis(1200),
          3,
          0.5);

  private final PlayerId alice = new PlayerId(UUID.randomUUID());
  private final PlayerId bob = new PlayerId(UUID.randomUUID());
  private final PlayerId carol = new PlayerId(UUID.randomUUID());
  private final ManualClock clock = new ManualClock();
  private final List<Sent> sent = new ArrayList<>();
  private final MatchRedisStore store = mock(MatchRedisStore.class);
  private final MatchFinishedPublisher publisher = mock(MatchFinishedPublisher.class);
  private MatchService service;

  @BeforeEach
  void setUp() {
    when(store.reserveRoomCode(any())).thenReturn("111111", "222222");
    service = newService();
  }

  private MatchService newService() {
    return new MatchService(
        new GameRegistry(List.of(new LudoRules(), new SnakesRules())),
        store,
        (player, envelope) -> sent.add(new Sent(player, envelope)),
        publisher,
        JSON,
        clock,
        new SimpleMeterRegistry(),
        SETTINGS);
  }

  private Envelope lastTo(PlayerId player) {
    return sent.stream()
        .filter(s -> s.player().equals(player))
        .reduce((a, b) -> b)
        .orElseThrow()
        .envelope();
  }

  private static Code codeOf(Runnable action) {
    try {
      action.run();
    } catch (ProtocolException e) {
      return e.code();
    }
    throw new AssertionError("expected a ProtocolException");
  }

  /** Alice rolls whenever it is her turn; the computer plays its own seat after its pause. */
  private void playToTheEnd(UUID matchId) {
    for (int i = 0; i < 2000 && !lastTo(alice).payload().path("over").asBoolean(); i++) {
      Envelope view = lastTo(alice);
      if (view.payload().path("legal").size() > 0) {
        service.move(alice, matchId, LiveMatchTest.ROLL, view.seq());
      } else {
        clock.advance(Duration.ofMillis(1200));
        service.sweep();
      }
    }
    assertThat(lastTo(alice).payload().path("over").asBoolean()).isTrue();
  }

  private static SeatProfile named(String name) {
    return new SeatProfile(name, "🧕", false);
  }

  @Test
  void twoStrangersInTheSameQueueGetAMatchWithEachOthersNames() {
    service.joinQueue(alice, "ludo-quick-2", named("Asha"));
    Envelope waiting = lastTo(alice);
    assertThat(waiting.type()).isEqualTo(Envelope.QUEUE_WAITING);
    assertThat(waiting.payload().path("waiting").asInt()).isEqualTo(1);
    assertThat(service.queuedPlayers()).isEqualTo(1);

    service.joinQueue(bob, "ludo-quick-2", named("Bhola"));
    Envelope toAlice = lastTo(alice);
    assertThat(toAlice.type()).isEqualTo(Envelope.MATCH_UPDATE);
    assertThat(toAlice.payload().has("state")).isTrue();
    assertThat(toAlice.payload().path("game").asString()).isEqualTo("ludo");
    JsonNode seats = toAlice.payload().path("seats");
    assertThat(seats.get(0).path("name").asString()).isEqualTo("Asha");
    assertThat(seats.get(1).path("name").asString()).isEqualTo("Bhola");
    assertThat(seats.get(1).path("bot").asBoolean()).isFalse();
    assertThat(lastTo(bob).matchId()).isEqualTo(toAlice.matchId());
    assertThat(service.queuedPlayers()).isZero();
  }

  @Test
  void aLonelyPlayerGetsDisclosedComputerOpponentsAfterTheWait() {
    service.joinQueue(alice, "ludo-classic-4", named("Asha"));
    clock.advance(Duration.ofSeconds(14));
    service.sweep();
    assertThat(lastTo(alice).type()).isEqualTo(Envelope.QUEUE_WAITING);

    clock.advance(Duration.ofSeconds(1));
    service.sweep();
    Envelope update = lastTo(alice);
    assertThat(update.type()).isEqualTo(Envelope.MATCH_UPDATE);
    JsonNode seats = update.payload().path("seats");
    assertThat(seats).hasSize(4);
    assertThat(seats.get(0).path("bot").asBoolean()).isFalse();
    for (int seat = 1; seat < 4; seat++) {
      assertThat(seats.get(seat).path("bot").asBoolean()).isTrue();
      assertThat(seats.get(seat).path("avatar").asString()).isEqualTo(SeatProfile.BOT_AVATAR);
    }
  }

  @Test
  void theComputerPlaysItsSeatAfterAShortPauseAndTheMatchCanFinish() {
    service.joinQueue(alice, "snakes-2", named("Asha"));
    clock.advance(Duration.ofSeconds(15));
    service.sweep();
    UUID matchId = UUID.fromString(lastTo(alice).matchId());

    playToTheEnd(matchId);
    assertThat(lastTo(alice).payload().path("outcome").asString()).isEqualTo("COMPLETED");
    ArgumentCaptor<MatchFinished> finished = ArgumentCaptor.forClass(MatchFinished.class);
    verify(publisher).publish(finished.capture());
    assertThat(finished.getValue().botSeats()).containsExactly(1);
    assertThat(finished.getValue().isHuman(0)).isTrue();
    verify(store).deleteSnapshot(matchId);
  }

  @Test
  void leavingTheQueueOrDisconnectingTakesThePlayerOut() {
    service.joinQueue(alice, "ludo-quick-2", named("Asha"));
    service.leaveQueue(alice);
    assertThat(service.queuedPlayers()).isZero();

    service.joinQueue(alice, "ludo-quick-2", named("Asha"));
    service.connectionChanged(alice, false);
    assertThat(service.queuedPlayers()).isZero();

    service.joinQueue(bob, "ludo-quick-2", named("Bhola"));
    assertThat(lastTo(bob).type()).isEqualTo(Envelope.QUEUE_WAITING); // nobody to match with
  }

  @Test
  void joiningAnotherQueueOrARoomLeavesTheFirstQueue() {
    service.joinQueue(alice, "ludo-quick-2", named("Asha"));
    service.joinQueue(alice, "ludo-quick-4", named("Asha"));
    assertThat(service.queuedPlayers()).isEqualTo(1);
    service.createRoom(alice, "ludo", LiveMatchTest.oneTokenDuel());
    assertThat(service.queuedPlayers()).isZero();
  }

  @Test
  void rejectsUnknownQuickMatchTables() {
    assertThat(codeOf(() -> service.joinQueue(alice, "chess-2", named("Asha"))))
        .isEqualTo(Code.UNKNOWN_GAME);
  }

  @Test
  void reactionsReachTheOthersAtTheTableAndAreLimited() {
    service.joinQueue(alice, "ludo-quick-2", named("Asha"));
    service.joinQueue(bob, "ludo-quick-2", named("Bhola"));
    UUID matchId = UUID.fromString(lastTo(alice).matchId());

    service.react(alice, matchId, "namaste");
    Envelope reaction = lastTo(bob);
    assertThat(reaction.type()).isEqualTo(Envelope.MATCH_REACTION);
    assertThat(reaction.payload().path("emote").asString()).isEqualTo("namaste");
    assertThat(reaction.payload().path("seat").asInt()).isZero();
    assertThat(lastTo(alice).type()).isNotEqualTo(Envelope.MATCH_REACTION); // not echoed

    assertThat(codeOf(() -> service.react(alice, matchId, "free text")))
        .isEqualTo(Code.BAD_REQUEST);
    service.react(alice, matchId, "clap");
    service.react(alice, matchId, "fire");
    assertThat(codeOf(() -> service.react(alice, matchId, "wow"))).isEqualTo(Code.RATE_LIMITED);
    assertThat(codeOf(() -> service.react(carol, matchId, "wow"))).isEqualTo(Code.NOT_IN_MATCH);
  }

  @Test
  void roomsShowWhoHasArrivedBeforeTheStart() {
    JsonNode threePlayers =
        ((tools.jackson.databind.node.ObjectNode) LiveMatchTest.oneTokenDuel().deepCopy())
            .put("players", 3);
    service.createRoom(alice, "ludo", threePlayers, named("Asha"));
    service.joinRoom(bob, "111111", "203.0.113.7", named("Bhola"));
    Envelope toAlice = lastTo(alice);
    assertThat(toAlice.payload().has("state")).isFalse();
    assertThat(toAlice.payload().path("players").asInt()).isEqualTo(2);
    assertThat(toAlice.payload().path("seats").get(1).path("name").asString()).isEqualTo("Bhola");
  }

  @Test
  void restoresRunningMatchesFromTheirSnapshotsAfterARestart() {
    service.joinQueue(alice, "ludo-quick-2", named("Asha"));
    service.joinQueue(bob, "ludo-quick-2", named("Bhola"));
    UUID matchId = UUID.fromString(lastTo(alice).matchId());
    long seq = lastTo(alice).seq();
    service.move(alice, matchId, LiveMatchTest.ROLL, seq);

    ArgumentCaptor<String> snapshot = ArgumentCaptor.forClass(String.class);
    verify(store, org.mockito.Mockito.atLeastOnce()).saveSnapshot(any(), snapshot.capture());
    when(store.loadSnapshots()).thenReturn(List.of(snapshot.getValue(), "not json"));

    MatchService restarted = newService();
    assertThat(restarted.recover()).isEqualTo(1);
    sent.clear();
    restarted.resume(bob, matchId);
    Envelope view = lastTo(bob);
    assertThat(view.seq()).isEqualTo(seq + 1);
    assertThat(view.payload().path("seats").get(0).path("name").asString()).isEqualTo("Asha");
    assertThat(view.payload().path("seats").get(0).path("connected").asBoolean()).isFalse();
  }

  @Test
  void aFinishedMatchIsNotRestored() {
    service.joinQueue(alice, "snakes-2", named("Asha"));
    clock.advance(Duration.ofSeconds(15));
    service.sweep();
    playToTheEnd(UUID.fromString(lastTo(alice).matchId()));
    assertThat(lastTo(alice).payload().path("outcome").asString()).isEqualTo("COMPLETED");
    ArgumentCaptor<String> snapshot = ArgumentCaptor.forClass(String.class);
    verify(store, org.mockito.Mockito.atLeastOnce()).saveSnapshot(any(), snapshot.capture());
    // Even if deleting the last snapshot failed, a game that is over is not brought back.
    when(store.loadSnapshots()).thenReturn(List.of(snapshot.getValue()));
    assertThat(newService().recover()).isZero();
  }
}
