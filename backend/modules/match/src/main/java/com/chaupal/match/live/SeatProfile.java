package com.chaupal.match.live;

import com.chaupal.platform.text.DisplayNames;
import java.util.List;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.JsonNode;

/**
 * How a seat is shown to the other players: a display name, an avatar, and whether the server's
 * computer plays it. Names come from players, so they are cleaned here (allowed characters, length,
 * a small blocklist); avatars must come from the app's fixed set. Computer seats are always marked,
 * so nobody is misled about who they are playing (BRD: instant bot fill, disclosed).
 */
public record SeatProfile(String name, String avatar, boolean bot) {

  public static final int MAX_NAME_LENGTH = DisplayNames.MAX_LENGTH;
  public static final String DEFAULT_AVATAR = DisplayNames.DEFAULT_AVATAR;
  public static final String BOT_AVATAR = "🤖";

  /** Names given to computer seats in quick matches. */
  static final List<String> BOT_NAMES =
      List.of(
          "Raju", "Meena", "Sonu", "Pinky", "Golu", "Munni", "Bablu", "Chhotu", "Guddu", "Rani");

  public SeatProfile {
    name = name.strip();
    avatar = avatar.strip();
  }

  /** A guest who sent no profile: the app shows "Player 2" etc. */
  public static SeatProfile anonymous() {
    return new SeatProfile("", DEFAULT_AVATAR, false);
  }

  /** A computer seat with a friendly name, disclosed as a computer. */
  public static SeatProfile bot(int index) {
    return new SeatProfile(BOT_NAMES.get(Math.floorMod(index, BOT_NAMES.size())), BOT_AVATAR, true);
  }

  /**
   * Reads {@code {"name": "...", "avatar": "..."}} from a client, cleaning or dropping bad input.
   */
  public static SeatProfile fromClient(@Nullable JsonNode profile) {
    if (profile == null || !profile.isObject()) {
      return anonymous();
    }
    return new SeatProfile(
        cleanName(text(profile.get("name"))), cleanAvatar(text(profile.get("avatar"))), false);
  }

  static String cleanName(@Nullable String raw) {
    return DisplayNames.clean(raw);
  }

  static String cleanAvatar(@Nullable String raw) {
    return DisplayNames.cleanAvatar(raw);
  }

  private static @Nullable String text(@Nullable JsonNode node) {
    return node != null && node.isString() ? node.asString() : null;
  }
}
