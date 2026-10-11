-- Crash reports sent by the app (NFR-Reliability: crash-free users >= 99.5%). Technical data only:
-- no player id, name or game content (DPDP data minimisation). Purged after the retention period.
CREATE SCHEMA IF NOT EXISTS telemetry;

CREATE TABLE telemetry.crash_reports (
    id           BIGSERIAL   PRIMARY KEY,
    received_at  TIMESTAMPTZ NOT NULL,
    occurred_at  TIMESTAMPTZ NOT NULL,
    kind         TEXT        NOT NULL,
    fatal        BOOLEAN     NOT NULL,
    message      TEXT        NOT NULL,
    stack        TEXT        NOT NULL,
    app_version  TEXT        NOT NULL,
    os_version   TEXT        NOT NULL,
    device       TEXT        NOT NULL
);

CREATE INDEX crash_reports_received_at_idx ON telemetry.crash_reports (received_at);
