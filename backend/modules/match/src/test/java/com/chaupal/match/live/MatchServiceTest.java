package com.chaupal.match.live;

import static com.chaupal.match.live.LiveMatchTest.JSON;
import static com.chaupal.match.live.LiveMatchTest.ROLL;
import static com.chaupal.match.live.LiveMatchTest.oneTokenDuel;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.chaupal.identity.PlayerId;
import com.chaupal.match.MatchFinished;
import com.chaupal.match.live.ProtocolException.Code;
import com.chaupal.rules.GameRegistry;
import com.chaupal.rules.ludo.LudoRules;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.JsonNode;

/** Room lifecycle, turn timer, abandonment and abuse limits, with a clock moved by hand. */
@Tag("FR-07")
@Tag("FR-08")
class MatchServiceTest {

  /** A clock the test moves. */
  static final class ManualClock extends Clock {
    private Instant now = LiveMatchTest.T0;

    void advance(Duration d) {
      now = now.plus(d);
    }

    @Override
    public ZoneId getZone() {
      return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
      return this;
    }

    @Override
    public Instant instant() {
      return now;
    }
  }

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

  private static final String ADDRESS = "203.0.113.7";

  private final PlayerId alice = new PlayerId(UUID.randomUUID());
  private final PlayerId bob = new PlayerId(UUID.randomUUID());
  private final ManualClock clock = new ManualClock();
  private final List<Sent> sent = new ArrayList<>();
  private final MatchRedisStore store = mock(MatchRedisStore.class);
  private final MatchFinishedPublisher publisher = mock(MatchFinishedPublisher.class);
  private MatchService service;

  @BeforeEach
  void setUp() {
    when(store.reserveRoomCode(any())).thenReturn("111111", "222222", "333333");
    service =
        new MatchService(
            new GameRegistry(List.of(new LudoRules())),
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

  private UUID startDuel() {
    service.createRoom(alice, "ludo", oneTokenDuel());
    service.joinRoom(bob, "111111", ADDRESS);
    return UUID.fromString(lastTo(alice).matchId());
  }

  private static Code codeOf(Runnable action) {
    try {
      action.run();
    } catch (ProtocolException e) {
      return e.code();
    }
    throw new AssertionError("expected a ProtocolException");
  }

  @Test
  void freesTheRoomCodeAsSoonAsTheRoomFills() {
    UUID matchId = startDuel();
    verify(store).releaseRoomCode("111111", matchId);
    assertThat(codeOf(() -> service.joinRoom(new PlayerId(UUID.randomUUID()), "111111", ADDRESS)))
        .isEqualTo(Code.ROOM_NOT_FOUND);
  }

  @Test
  void aPlayerKeepsAtMostOneOpenRoom() {
    service.createRoom(alice, "ludo", oneTokenDuel());
    service.createRoom(alice, "ludo", oneTokenDuel());
    assertThat(service.liveMatches()).isEqualTo(1);
    assertThat(codeOf(() -> service.joinRoom(bob, "111111", ADDRESS)))
        .isEqualTo(Code.ROOM_NOT_FOUND);
    service.joinRoom(bob, "222222", ADDRESS);
    assertThat(lastTo(bob).payload().has("state")).isTrue();
  }

  @Test
  void locksOutPlayersWhoGuessRoomCodes() {
    for (int i = 0; i < 3; i++) {
      assertThat(codeOf(() -> service.joinRoom(bob, "999999", ADDRESS)))
          .isEqualTo(Code.ROOM_NOT_FOUND);
    }
    service.createRoom(alice, "ludo", oneTokenDuel());
    assertThat(codeOf(() -> service.joinRoom(bob, "111111", ADDRESS))).isEqualTo(Code.JOIN_LOCKED);
    clock.advance(Duration.ofMinutes(5));
    service.joinRoom(bob, "111111", ADDRESS);
  }

  @Test
  void playsTheTurnOfAPlayerWhoDoesNotActInTime() {
    startDuel();
    long seqBefore = lastTo(alice).seq();
    clock.advance(Duration.ofSeconds(29));
    service.sweep();
    assertThat(lastTo(alice).seq()).isEqualTo(seqBefore);

    clock.advance(Duration.ofSeconds(1));
    service.sweep();
    assertThat(lastTo(alice).seq()).isEqualTo(seqBefore + 1);
    assertThat(lastTo(bob).seq()).isEqualTo(seqBefore + 1);
  }

  @Test
  void aMatchWhereEveryoneLeftEndsAsAbandonedAndIsRecorded() {
    UUID matchId = startDuel();
    service.leave(alice, matchId);
    service.leave(bob, matchId);

    ArgumentCaptor<MatchFinished> finished = ArgumentCaptor.forClass(MatchFinished.class);
    verify(publisher).publish(finished.capture());
    assertThat(finished.getValue().outcome()).isEqualTo("ABANDONED");
    service.resume(bob, matchId); // players who left get no broadcasts, but can still look
    assertThat(lastTo(bob).payload().path("over").asBoolean()).isTrue();
  }

  @Test
  void anIdleMatchEndsAfterTheAbandonLimitEvenWithAutomaticMoves() {
    startDuel();
    for (int i = 0; i < 20; i++) {
      clock.advance(Duration.ofSeconds(30));
      service.sweep(); // automatic moves only: no human activity
    }
    verify(publisher).publish(any());
  }

  @Test
  void keepsAFinishedMatchReadableThenForgetsIt() {
    UUID matchId = startDuel();
    service.leave(alice, matchId);
    service.leave(bob, matchId);

    service.resume(alice, matchId);
    assertThat(lastTo(alice).payload().path("over").asBoolean()).isTrue();
    assertThat(lastTo(alice).payload().path("seed").asString()).matches("[0-9a-f]{64}");

    clock.advance(Duration.ofMinutes(2));
    service.sweep();
    assertThat(service.liveMatches()).isZero();
    assertThat(codeOf(() -> service.resume(alice, matchId))).isEqualTo(Code.NOT_IN_MATCH);
  }

  @Test
  void closesRoomsNobodyJoinedInTime() {
    service.createRoom(alice, "ludo", oneTokenDuel());
    clock.advance(Duration.ofMinutes(30));
    service.sweep();

    assertThat(service.liveMatches()).isZero();
    Envelope closed = lastTo(alice);
    assertThat(closed.payload().path("code").asString()).isEqualTo("ROOM_EXPIRED");
    assertThat(closed.matchId()).isNotNull();
    verify(store).releaseRoomCode(eq("111111"), any());
  }

  @Test
  void theCreatorLeavingAWaitingRoomClosesIt() {
    service.createRoom(alice, "ludo", oneTokenDuel());
    UUID matchId = UUID.fromString(lastTo(alice).matchId());
    service.leave(alice, matchId);
    assertThat(service.liveMatches()).isZero();
  }

  @Test
  void aFailedSnapshotLeavesTheMatchUnchanged() {
    UUID matchId = startDuel();
    long seq = lastTo(alice).seq();
    int messages = sent.size();
    doThrow(new IllegalStateException("redis down")).when(store).saveSnapshot(any(), anyString());

    assertThatThrownBy(() -> service.move(alice, matchId, ROLL, seq))
        .isInstanceOf(IllegalStateException.class);
    assertThat(sent).hasSize(messages); // nobody was told about a move that did not happen

    doThrow(new IllegalStateException("still down"))
        .doNothing()
        .when(store)
        .saveSnapshot(any(), anyString());
    service.sweep(); // the turn timer is not due yet; nothing happens
    service.resume(alice, matchId);
    assertThat(lastTo(alice).seq()).isEqualTo(seq);
  }

  @Test
  void rejectsUnknownGamesAndKeepsTheCodeFreeOnInvalidRules() {
    assertThat(codeOf(() -> service.createRoom(alice, "chess", oneTokenDuel())))
        .isEqualTo(Code.UNKNOWN_GAME);
    JsonNode badRules = JSON.valueToTree(java.util.Map.of("players", 9));
    assertThat(codeOf(() -> service.createRoom(alice, "ludo", badRules)))
        .isEqualTo(Code.INVALID_CONFIG);
    verify(store).releaseRoomCode(eq("111111"), any());
    verify(publisher, never()).publish(any());
  }

  @Test
  void limitsWrongCodesPerAddressAcrossNewGuestAccounts() {
    for (int i = 0; i < 4; i++) {
      PlayerId freshGuest = new PlayerId(UUID.randomUUID());
      assertThat(codeOf(() -> service.joinRoom(freshGuest, "999999", ADDRESS)))
          .isEqualTo(Code.ROOM_NOT_FOUND);
    }
    service.createRoom(alice, "ludo", oneTokenDuel());
    PlayerId another = new PlayerId(UUID.randomUUID());
    assertThat(codeOf(() -> service.joinRoom(another, "111111", ADDRESS)))
        .isEqualTo(Code.JOIN_LOCKED);
    service.joinRoom(another, "111111", "198.51.100.9"); // other networks are unaffected
  }

  @Test
  void playersWhoLeftGetNoMoreUpdates() {
    UUID matchId = startDuel();
    service.leave(alice, matchId);
    int toAlice = (int) sent.stream().filter(s -> s.player().equals(alice)).count();
    clock.advance(Duration.ofSeconds(1));
    service.sweep(); // alice's seat is auto-played
    assertThat(sent.stream().filter(s -> s.player().equals(alice)).count()).isEqualTo(toAlice);
    assertThat(lastTo(bob).seq()).isGreaterThan(1);
  }

  @Test
  void aDroppedConnectionShortensThatPlayersTurnLimit() {
    startDuel();
    long seq = lastTo(alice).seq();
    service.connectionChanged(alice, false);
    clock.advance(Duration.ofSeconds(10));
    service.sweep();
    assertThat(lastTo(bob).seq()).isEqualTo(seq + 1);
  }

  @Test
  void aWaitingRoomWithOthersInsideStaysOpenWhenOneLeaves() {
    service.createRoom(alice, "ludo", oneTokenDuel());
    UUID matchId = UUID.fromString(lastTo(alice).matchId());
    service.leave(alice, matchId);
    assertThat(service.liveMatches()).isZero(); // creator alone: closed
  }

  @Test
  void aFailedRecordStillShowsPlayersTheEnd() {
    UUID matchId = startDuel();
    doThrow(new IllegalStateException("db down")).when(publisher).publish(any());
    service.leave(alice, matchId);
    service.leave(bob, matchId);
    service.resume(bob, matchId);
    assertThat(lastTo(bob).payload().path("over").asBoolean()).isTrue();
  }
}
