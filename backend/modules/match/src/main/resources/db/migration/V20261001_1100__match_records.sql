-- Finished matches with seed and move log, so any game can be replayed and audited
-- (build prompt §4 Traceability, CR-8). Written once per match by the outbox listener.
CREATE SCHEMA IF NOT EXISTS match;

CREATE TABLE match.match_records (
    match_id     UUID        PRIMARY KEY,
    game         TEXT        NOT NULL,
    seed         TEXT        NOT NULL,
    config       JSONB       NOT NULL,
    moves        JSONB       NOT NULL,
    players      JSONB       NOT NULL,
    ranking      JSONB       NOT NULL,
    finished_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX match_records_finished_at_idx ON match.match_records (finished_at);
