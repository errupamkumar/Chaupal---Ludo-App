-- Leaderboard (FR-14): the name and avatar a player chose to show on leaderboards. Nothing else is
-- stored about them; a player who never sets a name appears as "Player" (DPDP minimisation).
CREATE SCHEMA IF NOT EXISTS leaderboard;

CREATE TABLE leaderboard.profiles (
    player_id   UUID        PRIMARY KEY,
    name        TEXT        NOT NULL,
    avatar      TEXT        NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL
);
