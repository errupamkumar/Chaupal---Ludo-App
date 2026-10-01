package com.chaupal.identity.token;

import java.time.Duration;
import java.util.Base64;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Token settings. The HMAC secret is never stored in the repository: it comes from the environment
 * ({@code CHAUPAL_IDENTITY_JWT_SECRET}, base64, at least 32 bytes) and startup fails without it.
 *
 * @param secret base64-encoded HMAC-SHA256 key shared by every deployable that verifies tokens
 * @param issuer value of the {@code iss} claim
 * @param accessTokenTtl lifetime of access tokens
 * @param refreshTokenTtl lifetime of refresh tokens
 */
@ConfigurationProperties("chaupal.identity.jwt")
public record JwtProperties(
    String secret,
    @DefaultValue("chaupal") String issuer,
    @DefaultValue("15m") Duration accessTokenTtl,
    @DefaultValue("30d") Duration refreshTokenTtl) {

  static final int MIN_SECRET_BYTES = 32;

  public JwtProperties {
    byte[] key;
    try {
      key = Base64.getDecoder().decode(secret);
    } catch (IllegalArgumentException e) {
      throw new IllegalArgumentException("chaupal.identity.jwt.secret must be base64", e);
    }
    if (key.length < MIN_SECRET_BYTES) {
      throw new IllegalArgumentException(
          "chaupal.identity.jwt.secret must decode to at least " + MIN_SECRET_BYTES + " bytes");
    }
  }

  byte[] secretBytes() {
    return Base64.getDecoder().decode(secret);
  }
}
