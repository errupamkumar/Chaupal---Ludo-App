package com.chaupal.identity.token;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import java.time.Duration;
import java.util.Base64;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("NFR-Security")
class JwtPropertiesTest {

  private static final Duration TTL = Duration.ofMinutes(15);

  @Test
  void acceptsABase64SecretOfAtLeast32Bytes() {
    String secret = Base64.getEncoder().encodeToString(new byte[32]);
    assertThat(new JwtProperties(secret, "chaupal", TTL, TTL).secretBytes()).hasSize(32);
  }

  @Test
  void rejectsShortOrMalformedSecrets() {
    String shortSecret = Base64.getEncoder().encodeToString(new byte[31]);
    assertThatIllegalArgumentException()
        .isThrownBy(() -> new JwtProperties(shortSecret, "chaupal", TTL, TTL))
        .withMessageContaining("32 bytes");
    assertThatIllegalArgumentException()
        .isThrownBy(() -> new JwtProperties("%%%not-base64", "chaupal", TTL, TTL))
        .withMessageContaining("base64");
  }

  @Test
  void hashesRefreshTokensWithSha256() {
    assertThat(AuthService.hash("token")).hasSize(32).isEqualTo(AuthService.hash("token"));
    assertThat(AuthService.hash("token")).isNotEqualTo(AuthService.hash("other"));
  }
}
