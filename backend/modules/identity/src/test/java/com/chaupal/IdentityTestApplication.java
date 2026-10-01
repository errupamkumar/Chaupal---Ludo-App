package com.chaupal;

import com.chaupal.identity.CurrentPlayer;
import java.security.Principal;
import java.util.Map;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Boots the identity module alone for its integration tests. */
@SpringBootApplication
class IdentityTestApplication {

  /** A protected endpoint that echoes the authenticated player. */
  @RestController
  static class WhoAmIController {

    @GetMapping("/api/v1/test/me")
    Map<String, String> me(Principal principal) {
      return Map.of("playerId", CurrentPlayer.of(principal).toString());
    }
  }
}
