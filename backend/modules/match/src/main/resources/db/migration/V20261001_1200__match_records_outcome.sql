-- Expand: record how a match ended (COMPLETED, or ABANDONED when no human was playing any more).
ALTER TABLE match.match_records ADD COLUMN outcome TEXT NOT NULL DEFAULT 'COMPLETED';
