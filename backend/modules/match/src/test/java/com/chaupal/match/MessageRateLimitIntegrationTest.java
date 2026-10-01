package com.chaupal.match;

import static org.assertj.core.api.Assertions.assertThat;

import com.chaupal.identity.token.AuthService;
import com.chaupal.platform.testing.InfrastructureContainers;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** With the default limits, a flood of messages on one connection is refused (finding C2). */
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"chaupal.roles=realtime", "management.server.port=0"})
@Import(InfrastructureContainers.class)
@Tag("NFR-Security")
class MessageRateLimitIntegrationTest {

  @DynamicPropertySource
  static void secret(DynamicPropertyRegistry registry) {
    byte[] key = new byte[48];
    new SecureRandom().nextBytes(key);
    registry.add("chaupal.identity.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
  }

  @LocalServerPort private int port;
  @Autowired private AuthService auth;

  @Test
  void floodingOneConnectionIsRateLimited() throws Exception {
    try (TestPlayer player = TestPlayer.connect(port, auth.signInAsGuest().accessToken())) {
      for (int i = 0; i < 40; i++) {
        player.send("ping", null, null, TestPlayer.JSON.valueToTree(Map.of()));
      }
      assertThat(player.awaitType("error").path("payload").path("code").asString())
          .isEqualTo("RATE_LIMITED");
    }
  }
}
