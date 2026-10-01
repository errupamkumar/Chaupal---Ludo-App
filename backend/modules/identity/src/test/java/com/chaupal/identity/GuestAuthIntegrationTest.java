package com.chaupal.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.chaupal.platform.testing.PostgresContainer;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Base64;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** FR-01 guest sign-in, JWT access and refresh-token rotation with reuse detection. */
@SpringBootTest(
    properties = {
      "chaupal.roles=api",
      "chaupal.identity.rate-limit.guest-per-minute=1000",
      "chaupal.identity.rate-limit.refresh-per-minute=1000"
    })
@AutoConfigureMockMvc
@Import({PostgresContainer.class, GuestAuthIntegrationTest.TestClock.class})
@Tag("FR-01")
@Tag("NFR-Security")
class GuestAuthIntegrationTest {

  private static final JsonMapper JSON = JsonMapper.builder().build();

  @DynamicPropertySource
  static void secret(DynamicPropertyRegistry registry) {
    byte[] key = new byte[48];
    new SecureRandom().nextBytes(key);
    registry.add("chaupal.identity.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
  }

  @Autowired private MockMvc mvc;
  @Autowired private MutableClock clock;

  @BeforeEach
  void resetClock() {
    clock.set(Instant.now());
  }

  @Test
  void guestSignInReturnsTokensWithoutPersonalData() throws Exception {
    JsonNode tokens = signInAsGuest();
    assertThat(tokens.get("playerId").asString()).matches("[0-9a-f-]{36}");
    assertThat(tokens.get("accessToken").asString()).contains(".");
    assertThat(tokens.get("refreshToken").asString()).hasSizeGreaterThanOrEqualTo(43);
    assertThat(tokens.get("expiresIn").asLong()).isEqualTo(900);
  }

  @Test
  void accessTokenAuthenticatesTheGuest() throws Exception {
    JsonNode tokens = signInAsGuest();
    mvc.perform(get("/api/v1/test/me").header("Authorization", bearer(tokens)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.playerId").value(tokens.get("playerId").asString()));
  }

  @Test
  void protectedEndpointsRejectMissingOrForgedTokens() throws Exception {
    mvc.perform(get("/api/v1/test/me")).andExpect(status().isUnauthorized());
    mvc.perform(get("/api/v1/test/me").header("Authorization", "Bearer not.a.jwt"))
        .andExpect(status().isUnauthorized());
    String forged =
        "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4IiwiaXNzIjoiY2hhdXBhbCJ9."
            + "c2lnbmVkLXdpdGgtYW5vdGhlci1rZXktMDEyMzQ1Njc4OQ";
    mvc.perform(get("/api/v1/test/me").header("Authorization", "Bearer " + forged))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void refreshRotatesTokensForTheSameAccount() throws Exception {
    JsonNode first = signInAsGuest();
    JsonNode second = refresh(first.get("refreshToken").asString(), 200);

    assertThat(second.get("playerId")).isEqualTo(first.get("playerId"));
    assertThat(second.get("refreshToken")).isNotEqualTo(first.get("refreshToken"));
    mvc.perform(get("/api/v1/test/me").header("Authorization", bearer(second)))
        .andExpect(status().isOk());
  }

  @Test
  void reusingARefreshTokenRevokesTheWholeFamily() throws Exception {
    JsonNode first = signInAsGuest();
    JsonNode second = refresh(first.get("refreshToken").asString(), 200);

    refresh(first.get("refreshToken").asString(), 401); // replay of a used token
    refresh(second.get("refreshToken").asString(), 401); // the thief's and owner's chain is dead
  }

  @Test
  void expiredUnknownAndBlankRefreshTokensAreRejected() throws Exception {
    JsonNode tokens = signInAsGuest();
    clock.advance(Duration.ofDays(31));
    refresh(tokens.get("refreshToken").asString(), 401);
    refresh("unknown-token", 401);
    mvc.perform(
            post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"\"}"))
        .andExpect(status().isBadRequest());
  }

  private JsonNode signInAsGuest() throws Exception {
    String body =
        mvc.perform(post("/api/v1/auth/guest"))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return JSON.readTree(body);
  }

  private JsonNode refresh(String refreshToken, int expectedStatus) throws Exception {
    String body =
        mvc.perform(
                post("/api/v1/auth/refresh")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        JSON.writeValueAsString(java.util.Map.of("refreshToken", refreshToken))))
            .andExpect(status().is(expectedStatus))
            .andReturn()
            .getResponse()
            .getContentAsString();
    return JSON.readTree(body);
  }

  private static String bearer(JsonNode tokens) {
    return "Bearer " + tokens.get("accessToken").asString();
  }

  /** A clock tests can move forward, to exercise expiry. */
  static final class MutableClock extends Clock {
    private volatile Instant now = Instant.now();

    void set(Instant instant) {
      now = instant;
    }

    void advance(Duration duration) {
      now = now.plus(duration);
    }

    @Override
    public ZoneId getZone() {
      return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
      return this;
    }

    @Override
    public Instant instant() {
      return now;
    }
  }

  @TestConfiguration(proxyBeanMethods = false)
  static class TestClock {
    @Bean
    @Primary
    MutableClock mutableClock() {
      return new MutableClock();
    }
  }
}
