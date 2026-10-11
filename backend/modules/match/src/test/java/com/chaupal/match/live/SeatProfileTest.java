package com.chaupal.match.live;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/** Names are visible to strangers, so the server cleans what clients send (OWASP input rules). */
@Tag("FR-07")
@Tag("NFR-Security")
class SeatProfileTest {

  private static final JsonMapper JSON = JsonMapper.builder().build();

  private static SeatProfile from(String name, String avatar) {
    return SeatProfile.fromClient(JSON.valueToTree(Map.of("name", name, "avatar", avatar)));
  }

  @Test
  void keepsNamesInAnyScript() {
    assertThat(from("  Ramesh   Kumar ", "👨‍🌾").name()).isEqualTo("Ramesh Kumar");
    assertThat(from("सुनीता", "🧕").name()).isEqualTo("सुनीता");
    assertThat(from("Babu_lal-2", "👴").name()).isEqualTo("Babu_lal-2");
  }

  @Test
  void dropsLinksSymbolsAndAbuseAndCutsLongNames() {
    assertThat(from("visit http://x.io", "🙂").name()).isEmpty();
    assertThat(from("<script>", "🙂").name()).isEmpty();
    assertThat(from("Chu tiya", "🙂").name()).isEmpty();
    assertThat(from("A".repeat(40), "🙂").name()).hasSize(SeatProfile.MAX_NAME_LENGTH);
  }

  @Test
  void acceptsOnlyTheAppsAvatars() {
    assertThat(from("Meena", "🧕").avatar()).isEqualTo("🧕");
    assertThat(from("Meena", "💣").avatar()).isEqualTo(SeatProfile.DEFAULT_AVATAR);
  }

  @Test
  void treatsAMissingOrMalformedProfileAsAnonymous() {
    assertThat(SeatProfile.fromClient(null)).isEqualTo(SeatProfile.anonymous());
    assertThat(SeatProfile.fromClient(JSON.valueToTree("Ramesh")))
        .isEqualTo(SeatProfile.anonymous());
    assertThat(SeatProfile.fromClient(JSON.valueToTree(Map.of("name", 7))).name()).isEmpty();
  }

  @Test
  void computerSeatsAreAlwaysDisclosed() {
    SeatProfile bot = SeatProfile.bot(12);
    assertThat(bot.bot()).isTrue();
    assertThat(bot.avatar()).isEqualTo(SeatProfile.BOT_AVATAR);
    assertThat(SeatProfile.BOT_NAMES).contains(bot.name());
    assertThat(from("Raju", "🙂").bot()).isFalse(); // a client can never claim to be a computer
  }
}
