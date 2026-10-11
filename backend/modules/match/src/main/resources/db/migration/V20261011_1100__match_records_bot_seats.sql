-- Expand: which seats the server's computer played (quick-match fill); they earn no rewards.
ALTER TABLE match.match_records ADD COLUMN bot_seats JSONB NOT NULL DEFAULT '[]';
