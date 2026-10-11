package com.chaupal.leaderboard.weekly;

import static org.jooq.impl.DSL.field;
import static org.jooq.impl.DSL.name;
import static org.jooq.impl.DSL.table;

import com.chaupal.identity.PlayerId;
import com.chaupal.platform.text.DisplayNames;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.Record;
import org.jooq.Table;
import org.jooq.impl.SQLDataType;
import org.springframework.stereotype.Repository;

/** The name and avatar each player chose to show on leaderboards (cleaned like match names). */
@Repository
public class Profiles {

  /** What a leaderboard shows for a player. */
  public record Shown(String name, String avatar) {}

  private static final Table<Record> PROFILES = table(name("leaderboard", "profiles"));
  private static final Field<UUID> PLAYER_ID = field(name("player_id"), SQLDataType.UUID);
  private static final Field<String> NAME = field(name("name"), SQLDataType.VARCHAR);
  private static final Field<String> AVATAR = field(name("avatar"), SQLDataType.VARCHAR);
  private static final Field<OffsetDateTime> UPDATED_AT =
      field(name("updated_at"), SQLDataType.TIMESTAMPWITHTIMEZONE);

  private final DSLContext dsl;

  Profiles(DSLContext dsl) {
    this.dsl = dsl;
  }

  /** Saves the player's choice after cleaning it; returns what will be shown. */
  public Shown save(PlayerId player, String rawName, String rawAvatar, Instant now) {
    Shown shown = new Shown(DisplayNames.clean(rawName), DisplayNames.cleanAvatar(rawAvatar));
    OffsetDateTime at = OffsetDateTime.ofInstant(now, ZoneOffset.UTC);
    dsl.insertInto(PROFILES)
        .columns(PLAYER_ID, NAME, AVATAR, UPDATED_AT)
        .values(player.value(), shown.name(), shown.avatar(), at)
        .onConflict(PLAYER_ID)
        .doUpdate()
        .set(NAME, shown.name())
        .set(AVATAR, shown.avatar())
        .set(UPDATED_AT, at)
        .execute();
    return shown;
  }

  /** The profiles of the given players that exist (one query for a whole board). */
  public Map<UUID, Shown> find(Collection<UUID> players) {
    return dsl
        .select(PLAYER_ID, NAME, AVATAR)
        .from(PROFILES)
        .where(PLAYER_ID.in(players))
        .fetch()
        .stream()
        .collect(
            Collectors.toMap(r -> r.get(PLAYER_ID), r -> new Shown(r.get(NAME), r.get(AVATAR))));
  }
}
