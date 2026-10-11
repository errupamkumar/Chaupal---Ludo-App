package com.chaupal.match.record;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.chaupal.match.MatchFinished;
import com.chaupal.platform.testing.InfrastructureContainers;
import com.chaupal.rules.Rng;
import com.chaupal.rules.ludo.LudoConfig;
import com.chaupal.rules.ludo.LudoMove;
import com.chaupal.rules.ludo.LudoRules;
import com.chaupal.rules.ludo.LudoState;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** Match records are written once per match and are enough to replay it (traceability, CR-8). */
@SpringBootTest(properties = "chaupal.roles=worker")
@Import(InfrastructureContainers.class)
@Tag("CR-8")
@Tag("FR-07")
class MatchRecordWriterTest {

  @DynamicPropertySource
  static void secret(DynamicPropertyRegistry registry) {
    byte[] key = new byte[48];
    new SecureRandom().nextBytes(key);
    registry.add("chaupal.identity.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
  }

  @Autowired private MatchRecordWriter writer;
  @Autowired private JdbcTemplate jdbc;
  @Autowired private JsonMapper json;

  private final LudoRules rules = new LudoRules();
  private final LudoConfig config =
      new LudoConfig(
          2,
          1,
          List.of(6),
          true,
          3,
          true,
          true,
          List.of(0, 8, 13, 21, 26, 34, 39, 47),
          LudoConfig.EndCondition.FIRST_FINISHER,
          false);

  /** Plays a full game with the first legal move each time, as the server would record it. */
  private MatchFinished playedMatch() {
    String seed = Rng.newSeed();
    LudoState state = rules.initialState(config, seed);
    List<LudoMove> moves = new ArrayList<>();
    while (!rules.isTerminal(state)) {
      LudoMove move = rules.legalMoves(state, state.current()).get(0);
      moves.add(move);
      state = rules.apply(state, move).state();
    }
    String movesJson =
        json.writerFor(new TypeReference<List<LudoMove>>() {}).writeValueAsString(moves);
    return new MatchFinished(
        UUID.randomUUID(),
        "ludo",
        seed,
        json.writeValueAsString(config),
        movesJson,
        List.of(UUID.randomUUID().toString(), UUID.randomUUID().toString()),
        rules.result(state).ranking(),
        "COMPLETED",
        Instant.now(),
        List.of(1));
  }

  private int rowsFor(MatchFinished finished) {
    Integer rows =
        jdbc.queryForObject(
            "select count(*) from match.match_records where match_id = ?",
            Integer.class,
            finished.matchId());
    return rows == null ? 0 : rows;
  }

  @Test
  void storesAMatchOnceEvenWhenTheEventIsDeliveredTwice() {
    MatchFinished finished = playedMatch();
    writer.on(finished); // the listener runs asynchronously
    writer.on(finished); // at-least-once outbox redelivery

    await().atMost(Duration.ofSeconds(10)).until(() -> rowsFor(finished) >= 1);
    await()
        .during(Duration.ofSeconds(1))
        .atMost(Duration.ofSeconds(3))
        .until(() -> rowsFor(finished) == 1);
  }

  @Test
  void aStoredMatchReplaysToTheSameRanking() {
    MatchFinished finished = playedMatch();
    writer.on(finished);
    await().atMost(Duration.ofSeconds(10)).until(() -> rowsFor(finished) == 1);

    Map<String, Object> row =
        jdbc.queryForMap(
            "select seed, config::text as config, moves::text as moves, ranking::text as ranking"
                + " from match.match_records where match_id = ?",
            finished.matchId());
    LudoConfig storedConfig = json.readValue((String) row.get("config"), LudoConfig.class);
    List<LudoMove> storedMoves =
        json.readValue((String) row.get("moves"), new TypeReference<List<LudoMove>>() {});
    List<Integer> storedRanking =
        json.readValue((String) row.get("ranking"), new TypeReference<List<Integer>>() {});

    LudoState replay = rules.initialState(storedConfig, (String) row.get("seed"));
    for (LudoMove move : storedMoves) {
      replay = rules.apply(replay, move).state();
    }
    assertThat(rules.result(replay).ranking()).isEqualTo(storedRanking);
  }
}
