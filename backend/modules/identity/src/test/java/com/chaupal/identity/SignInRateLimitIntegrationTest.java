package com.chaupal.identity;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.chaupal.platform.testing.PostgresContainer;
import java.security.SecureRandom;
import java.util.Base64;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

/** One client cannot mint unlimited guest accounts or hammer refresh (review finding C2). */
@SpringBootTest(
    properties = {
      "chaupal.roles=api",
      "chaupal.identity.rate-limit.guest-per-minute=3",
      "chaupal.identity.rate-limit.refresh-per-minute=2"
    })
@AutoConfigureMockMvc
@Import(PostgresContainer.class)
@Tag("NFR-Security")
class SignInRateLimitIntegrationTest {

  @DynamicPropertySource
  static void secret(DynamicPropertyRegistry registry) {
    byte[] key = new byte[48];
    new SecureRandom().nextBytes(key);
    registry.add("chaupal.identity.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
  }

  @Autowired private MockMvc mvc;

  @Test
  void limitsGuestSignUpsPerAddress() throws Exception {
    for (int i = 0; i < 3; i++) {
      mvc.perform(post("/api/v1/auth/guest")).andExpect(status().isCreated());
    }
    mvc.perform(post("/api/v1/auth/guest"))
        .andExpect(status().isTooManyRequests())
        .andExpect(header().string("Retry-After", "60"))
        .andExpect(jsonPath("$.status").value(429));
  }

  @Test
  void limitsRefreshAttemptsPerAddress() throws Exception {
    String body = "{\"refreshToken\":\"guess\"}";
    for (int i = 0; i < 2; i++) {
      mvc.perform(
              post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON).content(body))
          .andExpect(status().isUnauthorized());
    }
    mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isTooManyRequests());
  }
}
