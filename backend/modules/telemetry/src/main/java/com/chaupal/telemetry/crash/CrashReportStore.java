package com.chaupal.telemetry.crash;

import static org.jooq.impl.DSL.field;
import static org.jooq.impl.DSL.name;
import static org.jooq.impl.DSL.table;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.InsertValuesStep9;
import org.jooq.Record;
import org.jooq.Table;
import org.jooq.impl.SQLDataType;
import org.springframework.stereotype.Repository;

/** Stores crash reports and deletes them after the retention period. */
@Repository
public class CrashReportStore {

  private static final Table<Record> REPORTS = table(name("telemetry", "crash_reports"));
  private static final Field<OffsetDateTime> RECEIVED_AT =
      field(name("received_at"), SQLDataType.TIMESTAMPWITHTIMEZONE);
  private static final Field<OffsetDateTime> OCCURRED_AT =
      field(name("occurred_at"), SQLDataType.TIMESTAMPWITHTIMEZONE);
  private static final Field<String> KIND = field(name("kind"), SQLDataType.VARCHAR);
  private static final Field<Boolean> FATAL = field(name("fatal"), SQLDataType.BOOLEAN);
  private static final Field<String> MESSAGE = field(name("message"), SQLDataType.VARCHAR);
  private static final Field<String> STACK = field(name("stack"), SQLDataType.VARCHAR);
  private static final Field<String> APP_VERSION = field(name("app_version"), SQLDataType.VARCHAR);
  private static final Field<String> OS_VERSION = field(name("os_version"), SQLDataType.VARCHAR);
  private static final Field<String> DEVICE = field(name("device"), SQLDataType.VARCHAR);

  private final DSLContext dsl;

  CrashReportStore(DSLContext dsl) {
    this.dsl = dsl;
  }

  /** Saves a batch of reports in one statement. */
  public void saveAll(List<CrashReport> reports, Instant receivedAt) {
    if (reports.isEmpty()) {
      return;
    }
    InsertValuesStep9<
            Record,
            OffsetDateTime,
            OffsetDateTime,
            String,
            Boolean,
            String,
            String,
            String,
            String,
            String>
        insert =
            dsl.insertInto(REPORTS)
                .columns(
                    RECEIVED_AT,
                    OCCURRED_AT,
                    KIND,
                    FATAL,
                    MESSAGE,
                    STACK,
                    APP_VERSION,
                    OS_VERSION,
                    DEVICE);
    for (CrashReport report : reports) {
      insert =
          insert.values(
              utc(receivedAt),
              utc(report.occurredAt()),
              report.kind(),
              report.fatal(),
              report.message(),
              report.stack(),
              report.appVersion(),
              report.osVersion(),
              report.device());
    }
    insert.execute();
  }

  /** Deletes reports received before {@code cutoff}; returns how many. */
  public int purgeReceivedBefore(Instant cutoff) {
    return dsl.deleteFrom(REPORTS).where(RECEIVED_AT.lt(utc(cutoff))).execute();
  }

  /** Reports received since {@code since}, newest first (for operators and tests). */
  public int countReceivedSince(Instant since) {
    return dsl.fetchCount(REPORTS, RECEIVED_AT.ge(utc(since)));
  }

  private static OffsetDateTime utc(Instant instant) {
    return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
  }
}
