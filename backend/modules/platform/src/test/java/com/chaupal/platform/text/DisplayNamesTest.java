package com.chaupal.platform.text;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/** Names and avatars shown to strangers are cleaned the same way everywhere (NFR-Security). */
@Tag("NFR-Security")
class DisplayNamesTest {

  @Test
  void keepsNamesInAnyScriptAndTidiesSpaces() {
    assertThat(DisplayNames.clean("  Ramesh   Kumar ")).isEqualTo("Ramesh Kumar");
    assertThat(DisplayNames.clean("सुनीता")).isEqualTo("सुनीता");
    assertThat(DisplayNames.clean("Babu_lal-2.0")).isEqualTo("Babu_lal-2.0");
  }

  @Test
  void dropsSymbolsLinksAbuseAndEmptyNames() {
    assertThat(DisplayNames.clean(null)).isEmpty();
    assertThat(DisplayNames.clean("   ")).isEmpty();
    assertThat(DisplayNames.clean("http://x.io")).isEmpty();
    assertThat(DisplayNames.clean("<b>")).isEmpty();
    assertThat(DisplayNames.clean("Chu-tiya")).isEmpty();
  }

  @Test
  void cutsLongNamesByCharactersNotBytes() {
    assertThat(DisplayNames.clean("A".repeat(40))).hasSize(DisplayNames.MAX_LENGTH);
    String hindi = "क".repeat(20);
    assertThat(DisplayNames.clean(hindi).codePointCount(0, DisplayNames.clean(hindi).length()))
        .isEqualTo(DisplayNames.MAX_LENGTH);
  }

  @Test
  void acceptsOnlyOfferedAvatars() {
    assertThat(DisplayNames.cleanAvatar(" 🧕 ")).isEqualTo("🧕");
    assertThat(DisplayNames.cleanAvatar("💣")).isEqualTo(DisplayNames.DEFAULT_AVATAR);
    assertThat(DisplayNames.cleanAvatar(null)).isEqualTo(DisplayNames.DEFAULT_AVATAR);
  }
}
