package com.chaupal.identity;

import java.security.Principal;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/** Resolves the authenticated player behind an HTTP or WebSocket request. */
public final class CurrentPlayer {

  private CurrentPlayer() {}

  /**
   * The player id carried by a JWT-authenticated principal.
   *
   * @throws IllegalArgumentException if the principal was not authenticated with an access token
   */
  public static PlayerId of(Principal principal) {
    if (principal instanceof JwtAuthenticationToken token) {
      String subject = token.getToken().getSubject();
      if (subject != null) {
        return PlayerId.parse(subject);
      }
    }
    throw new IllegalArgumentException("not a JWT-authenticated player");
  }
}
