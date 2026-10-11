package com.chaupal.platform.text;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * Player-chosen names and avatars are shown to strangers (matches, leaderboards), so every module
 * cleans them the same way: allowed characters in any script, at most 16 characters, a small
 * blocklist, and avatars only from the app's fixed set. Moderation proper is FR-11.
 */
public final class DisplayNames {

  public static final int MAX_LENGTH = 16;
  public static final String DEFAULT_AVATAR = "🙂";

  /** The avatars the app offers (mobile/src/games/core/players.ts), plus the default. */
  public static final Set<String> AVATARS =
      Set.of(
          "👳‍♂️",
          "🧕",
          "👨‍🌾",
          "👩‍🌾",
          "🧔",
          "👵",
          "👴",
          "👦",
          "👧",
          "🐯",
          "🦁",
          "🐘",
          DEFAULT_AVATAR);

  /** Letters (any script, with combining marks), digits, spaces and . _ - only. */
  private static final Pattern ALLOWED = Pattern.compile("[\\p{L}\\p{M}\\p{Nd} ._-]+");

  /** Obvious abuse in English and romanised Hindi. */
  private static final List<String> BLOCKED =
      List.of("fuck", "shit", "bitch", "chutiya", "madarchod", "behenchod", "bhosdi", "gandu");

  private DisplayNames() {}

  /** The cleaned name, or empty when nothing acceptable is left (the app then shows a default). */
  public static String clean(@Nullable String raw) {
    if (raw == null) {
      return "";
    }
    String name = Normalizer.normalize(raw, Normalizer.Form.NFC).replaceAll("\\s+", " ").strip();
    if (name.codePointCount(0, name.length()) > MAX_LENGTH) {
      name = name.substring(0, name.offsetByCodePoints(0, MAX_LENGTH)).strip();
    }
    if (name.isEmpty() || !ALLOWED.matcher(name).matches()) {
      return "";
    }
    String folded = name.toLowerCase(Locale.ROOT).replaceAll("[ ._-]", "");
    return BLOCKED.stream().anyMatch(folded::contains) ? "" : name;
  }

  /** The avatar if the app offers it, else the default. */
  public static String cleanAvatar(@Nullable String raw) {
    return raw != null && AVATARS.contains(raw.strip()) ? raw.strip() : DEFAULT_AVATAR;
  }
}
