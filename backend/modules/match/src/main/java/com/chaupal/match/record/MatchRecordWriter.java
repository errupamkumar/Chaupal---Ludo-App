package com.chaupal.match.record;

import static org.jooq.impl.DSL.field;
import static org.jooq.impl.DSL.name;
import static org.jooq.impl.DSL.table;

import com.chaupal.match.MatchFinished;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.JSONB;
import org.jooq.Record;
import org.jooq.Table;
import org.jooq.impl.SQLDataType;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * Stores each finished match with its seed and move log (replay and audit). Delivery is
 * at-least-once through the outbox, so the insert ignores a match that is already stored.
 */
@Component
class MatchRecordWriter {

  private static final Table<Record> RECORDS = table(name("match", "match_records"));
  private static final Field<UUID> MATCH_ID = field(name("match_id"), SQLDataType.UUID);
  private static final Field<String> GAME = field(name("game"), SQLDataType.VARCHAR);
  private static final Field<String> SEED = field(name("seed"), SQLDataType.VARCHAR);
  private static final Field<JSONB> CONFIG = field(name("config"), SQLDataType.JSONB);
  private static final Field<JSONB> MOVES = field(name("moves"), SQLDataType.JSONB);
  private static final Field<JSONB> PLAYERS = field(name("players"), SQLDataType.JSONB);
  private static final Field<JSONB> RANKING = field(name("ranking"), SQLDataType.JSONB);
  private static final Field<String> OUTCOME = field(name("outcome"), SQLDataType.VARCHAR);
  private static final Field<JSONB> BOT_SEATS = field(name("bot_seats"), SQLDataType.JSONB);
  private static final Field<OffsetDateTime> FINISHED_AT =
      field(name("finished_at"), SQLDataType.TIMESTAMPWITHTIMEZONE);

  private final DSLContext dsl;
  private final JsonMapper json;

  MatchRecordWriter(DSLContext dsl, JsonMapper json) {
    this.dsl = dsl;
    this.json = json;
  }

  @ApplicationModuleListener
  void on(MatchFinished finished) {
    dsl.insertInto(RECORDS)
        .columns(
            MATCH_ID, GAME, SEED, CONFIG, MOVES, PLAYERS, RANKING, OUTCOME, FINISHED_AT, BOT_SEATS)
        .values(
            finished.matchId(),
            finished.game(),
            finished.seed(),
            JSONB.valueOf(finished.config()),
            JSONB.valueOf(finished.moves()),
            JSONB.valueOf(json.writeValueAsString(finished.players())),
            JSONB.valueOf(json.writeValueAsString(finished.ranking())),
            finished.outcome(),
            OffsetDateTime.ofInstant(finished.finishedAt(), ZoneOffset.UTC),
            JSONB.valueOf(json.writeValueAsString(finished.botSeats())))
        .onConflictDoNothing()
        .execute();
  }
}
