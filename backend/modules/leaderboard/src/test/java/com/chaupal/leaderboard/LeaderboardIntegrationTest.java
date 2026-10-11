package com.chaupal.leaderboard;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.chaupal.identity.PlayerId;
import com.chaupal.leaderboard.weekly.WeeklyBoard;
import com.chaupal.match.MatchFinished;
import com.chaupal.platform.testing.InfrastructureContainers;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;

/** Weekly wins, counted once per match, shown with the names players chose (FR-14). */
@SpringBootTest(properties = "chaupal.roles=api")
@AutoConfigureMockMvc
@Import(InfrastructureContainers.class)
@Tag("FR-14")
class LeaderboardIntegrationTest {

  @DynamicPropertySource
  static void secret(DynamicPropertyRegistry registry) {
    byte[] key = new byte[48];
    new SecureRandom().nextBytes(key);
    registry.add("chaupal.identity.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
  }

  @Autowired private WeeklyBoard board;
  @Autowired private MockMvc mvc;
  @Autowired private StringRedisTemplate redis;
  @Autowired private ApplicationEventPublisher events;
  @Autowired private TransactionTemplate transactions;

  @BeforeEach
  void emptyBoards() {
    var keys = redis.keys("lb:*");
    if (keys != null && !keys.isEmpty()) {
      redis.delete(keys);
    }
  }

  private static List<PlayerId> players(int n) {
    return IntStream.range(0, n).mapToObj(i -> new PlayerId(UUID.randomUUID())).toList();
  }

  private static MatchFinished finished(
      List<PlayerId> players,
      List<Integer> ranking,
      String outcome,
      boolean teams,
      List<Integer> bots) {
    return new MatchFinished(
        UUID.randomUUID(),
        "ludo",
        "0".repeat(64),
        "{\"teams\":" + teams + "}",
        "[]",
        players.stream().map(PlayerId::toString).toList(),
        ranking,
        outcome,
        Instant.now(),
        bots);
  }

  @Test
  void countsEachWinOnceAndIgnoresComputersAndAbandonedMatches() {
    List<PlayerId> four = players(4);
    MatchFinished team = finished(four, List.of(1, 3, 0, 2), "COMPLETED", true, List.of(3));
    board.count(team);
    board.count(team); // repeated delivery
    board.count(finished(four, List.of(0, 1), "ABANDONED", false, List.of()));
    board.count(finished(four, List.of(1, 0), "COMPLETED", false, List.of()));

    List<WeeklyBoard.Entry> top = board.top(10);
    assertThat(top).hasSize(1); // the computer partner earned no place
    assertThat(top.get(0).player()).isEqualTo(four.get(1).value());
    assertThat(top.get(0).wins()).isEqualTo(2);
    assertThat(board.rankOf(four.get(1))).isNotNull();
    assertThat(board.rankOf(four.get(0))).isNull();
  }

  @Test
  void showsTheBoardWithChosenNamesAndTheCallersPlace() throws Exception {
    List<PlayerId> two = players(2);
    board.count(finished(two, List.of(0, 1), "COMPLETED", false, List.of()));
    var winner = jwt().jwt(j -> j.subject(two.get(0).toString()));
    mvc.perform(
            put("/api/v1/profile")
                .with(winner)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"  Asha  \",\"avatar\":\"🧕\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.name").value("Asha"));

    mvc.perform(get("/api/v1/leaderboard/weekly").with(winner))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.week").isString())
        .andExpect(jsonPath("$.top[0].name").value("Asha"))
        .andExpect(jsonPath("$.top[0].avatar").value("🧕"))
        .andExpect(jsonPath("$.top[0].wins").value(1))
        .andExpect(jsonPath("$.top[0].you").value(true))
        .andExpect(jsonPath("$.you.rank").value(1));

    var loser = jwt().jwt(j -> j.subject(two.get(1).toString()));
    mvc.perform(get("/api/v1/leaderboard/weekly").with(loser).param("limit", "500"))
        .andExpect(jsonPath("$.top[0].you").value(false))
        .andExpect(jsonPath("$.you").doesNotExist());
  }

  @Test
  void countsMatchesPublishedAsEventsAndSkipsEmptyRankings() throws Exception {
    List<PlayerId> two = players(2);
    transactions.executeWithoutResult(
        status -> events.publishEvent(finished(two, List.of(1, 0), "COMPLETED", false, List.of())));
    for (int i = 0; i < 100 && board.rankOf(two.get(1)) == null; i++) {
      Thread.sleep(50);
    }
    assertThat(board.rankOf(two.get(1))).isNotNull();
    board.count(finished(players(2), List.of(), "COMPLETED", false, List.of()));
    assertThat(board.top(10)).hasSize(1);
  }

  @Test
  void showsPlayersWithoutAProfileWithADefaultLook() throws Exception {
    List<PlayerId> two = players(2);
    board.count(finished(two, List.of(0, 1), "COMPLETED", false, List.of()));
    mvc.perform(
            get("/api/v1/leaderboard/weekly")
                .with(jwt().jwt(j -> j.subject(two.get(0).toString()))))
        .andExpect(jsonPath("$.top[0].name").value(""))
        .andExpect(jsonPath("$.top[0].avatar").value("🙂"))
        .andExpect(jsonPath("$.you.name").value(""));
  }

  @Test
  void cleansUnsuitableNamesAndNeedsSignIn() throws Exception {
    var someone = jwt().jwt(j -> j.subject(UUID.randomUUID().toString()));
    mvc.perform(
            put("/api/v1/profile")
                .with(someone)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"<b>spam</b>\",\"avatar\":\"💣\"}"))
        .andExpect(jsonPath("$.name").value(""))
        .andExpect(jsonPath("$.avatar").value("🙂"));
    mvc.perform(get("/api/v1/leaderboard/weekly")).andExpect(status().isUnauthorized());
  }
}
