-- Identity (FR-01). Guest accounts hold no personal data (DPDP data minimisation, CR-7).
CREATE SCHEMA IF NOT EXISTS identity;

CREATE TABLE identity.accounts (
    id          UUID        PRIMARY KEY,
    kind        TEXT        NOT NULL CHECK (kind IN ('guest')),
    created_at  TIMESTAMPTZ NOT NULL
);

-- Refresh tokens are stored only as SHA-256 hashes. A family is one chain of rotations; reusing
-- an already-rotated token revokes the whole family (theft detection).
CREATE TABLE identity.refresh_tokens (
    id          UUID        PRIMARY KEY,
    account_id  UUID        NOT NULL REFERENCES identity.accounts (id) ON DELETE CASCADE,
    family_id   UUID        NOT NULL,
    token_hash  BYTEA       NOT NULL UNIQUE,
    issued_at   TIMESTAMPTZ NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    revoked_at  TIMESTAMPTZ
);

CREATE INDEX refresh_tokens_family_idx ON identity.refresh_tokens (family_id);
CREATE INDEX refresh_tokens_account_idx ON identity.refresh_tokens (account_id);
