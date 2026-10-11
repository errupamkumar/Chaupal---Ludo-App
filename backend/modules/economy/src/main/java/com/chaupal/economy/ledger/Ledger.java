package com.chaupal.economy.ledger;

import static org.jooq.impl.DSL.field;
import static org.jooq.impl.DSL.name;
import static org.jooq.impl.DSL.table;

import com.chaupal.economy.Currency;
import com.chaupal.economy.Wallet;
import com.chaupal.identity.PlayerId;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Objects;
import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.Record;
import org.jooq.Table;
import org.jooq.impl.SQLDataType;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * The append-only double-entry ledger (build prompt §3 Economy). The only way value enters a
 * player's account is {@link #mint}: the game's mint account pays and the player receives, in one
 * entry whose postings sum to zero. There is deliberately no method that takes value from one
 * player and gives it to another (CR-2) — {@code EconomyComplianceTest} keeps it that way.
 */
@Repository
public class Ledger {

  static final String MINT = "system:mint";

  private static final Table<Record> ACCOUNTS = table(name("economy", "accounts"));
  private static final Table<Record> ENTRIES = table(name("economy", "entries"));
  private static final Table<Record> POSTINGS = table(name("economy", "postings"));
  private static final Table<Record> BALANCES = table(name("economy", "balances"));
  private static final Field<Long> ID = field(name("id"), SQLDataType.BIGINT);
  private static final Field<String> OWNER = field(name("owner"), SQLDataType.VARCHAR);
  private static final Field<String> CURRENCY = field(name("currency"), SQLDataType.VARCHAR);
  private static final Field<String> IDEMPOTENCY_KEY =
      field(name("idempotency_key"), SQLDataType.VARCHAR);
  private static final Field<String> REASON = field(name("reason"), SQLDataType.VARCHAR);
  private static final Field<String> REFERENCE = field(name("reference"), SQLDataType.VARCHAR);
  private static final Field<OffsetDateTime> CREATED_AT =
      field(name("created_at"), SQLDataType.TIMESTAMPWITHTIMEZONE);
  private static final Field<Long> ENTRY_ID = field(name("entry_id"), SQLDataType.BIGINT);
  private static final Field<Long> ACCOUNT_ID = field(name("account_id"), SQLDataType.BIGINT);
  private static final Field<Long> AMOUNT = field(name("amount"), SQLDataType.BIGINT);
  private static final Field<Long> BALANCE = field(name("balance"), SQLDataType.BIGINT);

  /** The stored balance in an upsert, qualified so it is not confused with EXCLUDED.balance. */
  private static final Field<Long> STORED_BALANCE =
      field(name("economy", "balances", "balance"), SQLDataType.BIGINT);

  private final DSLContext dsl;

  Ledger(DSLContext dsl) {
    this.dsl = dsl;
  }

  /**
   * Gives a player {@code amount} minted by the game, exactly once per {@code idempotencyKey}
   * (at-least-once event delivery and retried requests are safe).
   *
   * @return true if this call granted it, false if the key was already used
   */
  @Transactional
  public boolean mint(
      PlayerId player,
      Currency currency,
      long amount,
      String reason,
      String reference,
      String idempotencyKey,
      Instant now) {
    if (amount <= 0) {
      throw new IllegalArgumentException("a grant must be positive: " + amount);
    }
    Long entryId =
        dsl.insertInto(ENTRIES)
            .columns(IDEMPOTENCY_KEY, REASON, REFERENCE, CREATED_AT)
            .values(
                idempotencyKey, reason, reference, OffsetDateTime.ofInstant(now, ZoneOffset.UTC))
            .onConflictDoNothing()
            .returningResult(ID)
            .fetchOne(ID);
    if (entryId == null) {
      return false;
    }
    post(entryId, account(MINT, currency), -amount);
    post(entryId, account(owner(player), currency), amount);
    return true;
  }

  /** The player's current balances (zero for accounts never credited). */
  public Wallet wallet(PlayerId player) {
    return new Wallet(balance(player, Currency.COINS), balance(player, Currency.XP));
  }

  public long balance(PlayerId player, Currency currency) {
    Long balance =
        dsl.select(BALANCE)
            .from(BALANCES)
            .join(ACCOUNTS)
            .on(ACCOUNT_ID.eq(ID))
            .where(OWNER.eq(owner(player)).and(CURRENCY.eq(currency.name())))
            .fetchOne(BALANCE);
    return balance == null ? 0 : balance;
  }

  /** Every entry's postings sum to zero (double-entry invariant), checked over the whole ledger. */
  public boolean balanced() {
    List<Long> sums =
        dsl.select(org.jooq.impl.DSL.sum(AMOUNT).cast(SQLDataType.BIGINT))
            .from(POSTINGS)
            .groupBy(ENTRY_ID)
            .fetch(0, Long.class);
    return sums.stream().allMatch(sum -> sum == 0);
  }

  private void post(long entryId, long accountId, long amount) {
    dsl.insertInto(POSTINGS)
        .columns(ENTRY_ID, ACCOUNT_ID, AMOUNT)
        .values(entryId, accountId, amount)
        .execute();
    dsl.insertInto(BALANCES)
        .columns(ACCOUNT_ID, BALANCE)
        .values(accountId, amount)
        .onConflict(ACCOUNT_ID)
        .doUpdate()
        .set(BALANCE, STORED_BALANCE.plus(amount))
        .execute();
  }

  private long account(String owner, Currency currency) {
    dsl.insertInto(ACCOUNTS)
        .columns(OWNER, CURRENCY)
        .values(owner, currency.name())
        .onConflictDoNothing()
        .execute();
    // The row exists now (inserted above or before), so exactly one is found.
    return Objects.requireNonNull(
        dsl.select(ID)
            .from(ACCOUNTS)
            .where(OWNER.eq(owner).and(CURRENCY.eq(currency.name())))
            .fetchSingle(ID),
        "account id");
  }

  private static String owner(PlayerId player) {
    return "player:" + player;
  }
}
