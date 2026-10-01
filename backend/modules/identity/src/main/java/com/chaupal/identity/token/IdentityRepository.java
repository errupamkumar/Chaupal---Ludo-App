package com.chaupal.identity.token;

import static org.jooq.impl.DSL.field;
import static org.jooq.impl.DSL.name;
import static org.jooq.impl.DSL.table;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.Record;
import org.jooq.Table;
import org.jooq.impl.SQLDataType;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Repository;

/**
 * SQL for the identity schema (ADR-0004). Table and column references are declared here once; jOOQ
 * code generation replaces them when the schema grows (tracked follow-up F-03).
 */
@Repository
class IdentityRepository {

  private static final Table<Record> ACCOUNTS = table(name("identity", "accounts"));
  private static final Table<Record> REFRESH_TOKENS = table(name("identity", "refresh_tokens"));
  private static final Field<UUID> ID = field(name("id"), SQLDataType.UUID);
  private static final Field<String> KIND = field(name("kind"), SQLDataType.VARCHAR);
  private static final Field<OffsetDateTime> CREATED_AT =
      field(name("created_at"), SQLDataType.TIMESTAMPWITHTIMEZONE);
  private static final Field<UUID> ACCOUNT_ID = field(name("account_id"), SQLDataType.UUID);
  private static final Field<UUID> FAMILY_ID = field(name("family_id"), SQLDataType.UUID);
  private static final Field<byte[]> TOKEN_HASH = field(name("token_hash"), SQLDataType.BLOB);
  private static final Field<OffsetDateTime> ISSUED_AT =
      field(name("issued_at"), SQLDataType.TIMESTAMPWITHTIMEZONE);
  private static final Field<OffsetDateTime> EXPIRES_AT =
      field(name("expires_at"), SQLDataType.TIMESTAMPWITHTIMEZONE);
  private static final Field<OffsetDateTime> USED_AT =
      field(name("used_at"), SQLDataType.TIMESTAMPWITHTIMEZONE);
  private static final Field<OffsetDateTime> REVOKED_AT =
      field(name("revoked_at"), SQLDataType.TIMESTAMPWITHTIMEZONE);

  /** A stored refresh token. */
  record StoredToken(
      UUID id,
      UUID accountId,
      UUID familyId,
      OffsetDateTime expiresAt,
      @Nullable OffsetDateTime usedAt,
      @Nullable OffsetDateTime revokedAt) {}

  private final DSLContext dsl;

  IdentityRepository(DSLContext dsl) {
    this.dsl = dsl;
  }

  void insertGuest(UUID accountId, OffsetDateTime now) {
    dsl.insertInto(ACCOUNTS)
        .columns(ID, KIND, CREATED_AT)
        .values(accountId, "guest", now)
        .execute();
  }

  void insertRefreshToken(
      UUID accountId, UUID familyId, byte[] hash, OffsetDateTime now, OffsetDateTime expiresAt) {
    dsl.insertInto(REFRESH_TOKENS)
        .columns(ID, ACCOUNT_ID, FAMILY_ID, TOKEN_HASH, ISSUED_AT, EXPIRES_AT)
        .values(UUID.randomUUID(), accountId, familyId, hash, now, expiresAt)
        .execute();
  }

  /** Locks the row so two concurrent refreshes with the same token cannot both succeed. */
  Optional<StoredToken> findForUpdate(byte[] hash) {
    return dsl.select(ID, ACCOUNT_ID, FAMILY_ID, EXPIRES_AT, USED_AT, REVOKED_AT)
        .from(REFRESH_TOKENS)
        .where(TOKEN_HASH.eq(hash))
        .forUpdate()
        .fetchOptional(
            r ->
                new StoredToken(
                    r.get(ID),
                    r.get(ACCOUNT_ID),
                    r.get(FAMILY_ID),
                    r.get(EXPIRES_AT),
                    r.get(USED_AT),
                    r.get(REVOKED_AT)));
  }

  void markUsed(UUID tokenId, OffsetDateTime now) {
    dsl.update(REFRESH_TOKENS).set(USED_AT, now).where(ID.eq(tokenId)).execute();
  }

  void revokeFamily(UUID familyId, OffsetDateTime now) {
    dsl.update(REFRESH_TOKENS)
        .set(REVOKED_AT, now)
        .where(FAMILY_ID.eq(familyId).and(REVOKED_AT.isNull()))
        .execute();
  }
}
