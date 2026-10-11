-- Economy (FR-10, CR-1..CR-5): an append-only double-entry ledger. Every grant is one entry with
-- two postings that sum to zero: the game's mint account pays, the player's account receives.
-- Coins are minted by the game only; there is no way to move value between two players, and no
-- currency is ever staked in a match (BRD hard rule, Online Gaming Act 2025).
CREATE SCHEMA IF NOT EXISTS economy;

CREATE TABLE economy.accounts (
    id        BIGSERIAL PRIMARY KEY,
    owner     TEXT      NOT NULL,            -- 'player:<uuid>' or 'system:mint'
    currency  TEXT      NOT NULL CHECK (currency IN ('COINS', 'XP')),
    UNIQUE (owner, currency)
);

CREATE TABLE economy.entries (
    id               BIGSERIAL   PRIMARY KEY,
    idempotency_key  TEXT        NOT NULL UNIQUE,
    reason           TEXT        NOT NULL,
    reference        TEXT        NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL
);

CREATE TABLE economy.postings (
    entry_id    BIGINT NOT NULL REFERENCES economy.entries (id),
    account_id  BIGINT NOT NULL REFERENCES economy.accounts (id),
    amount      BIGINT NOT NULL CHECK (amount <> 0),
    PRIMARY KEY (entry_id, account_id)
);

CREATE INDEX postings_account_idx ON economy.postings (account_id);

-- Cached balances, updated in the same transaction as the postings; never edited on their own.
CREATE TABLE economy.balances (
    account_id  BIGINT PRIMARY KEY REFERENCES economy.accounts (id),
    balance     BIGINT NOT NULL
);

-- One daily reward per player per day (India time), with the streak it continued.
CREATE TABLE economy.daily_claims (
    player_id   UUID    NOT NULL,
    claim_date  DATE    NOT NULL,
    streak      INT     NOT NULL CHECK (streak BETWEEN 1 AND 7),
    coins       INT     NOT NULL CHECK (coins > 0),
    PRIMARY KEY (player_id, claim_date)
);
