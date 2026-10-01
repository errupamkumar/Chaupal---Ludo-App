package com.chaupal.identity.token;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.UUID;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Guest sign-in and refresh-token rotation with reuse detection (FR-01, build prompt §3 Auth).
 * Refresh tokens are random 256-bit values; only their SHA-256 hash is stored.
 */
@Service
public class AuthService {

  private static final SecureRandom RANDOM = new SecureRandom();

  private final IdentityRepository repository;
  private final JwtEncoder encoder;
  private final JwtProperties properties;
  private final Clock clock;

  AuthService(
      IdentityRepository repository, JwtEncoder encoder, JwtProperties properties, Clock clock) {
    this.repository = repository;
    this.encoder = encoder;
    this.properties = properties;
    this.clock = clock;
  }

  /** Creates a guest account (no personal data) and signs it in. */
  @Transactional
  public TokenPair signInAsGuest() {
    UUID accountId = UUID.randomUUID();
    repository.insertGuest(accountId, now());
    return issue(accountId, UUID.randomUUID());
  }

  /**
   * Exchanges a refresh token for a new pair. A token can be used once; presenting a used token
   * again means it was stolen or replayed, so every token of its family is revoked.
   *
   * @throws InvalidRefreshTokenException for unknown, expired, revoked or reused tokens
   */
  @Transactional(noRollbackFor = InvalidRefreshTokenException.class)
  public TokenPair refresh(String refreshToken) {
    IdentityRepository.StoredToken stored =
        repository
            .findForUpdate(hash(refreshToken))
            .orElseThrow(() -> new InvalidRefreshTokenException("unknown refresh token"));
    OffsetDateTime now = now();
    if (stored.revokedAt() != null) {
      throw new InvalidRefreshTokenException("refresh token revoked");
    }
    if (stored.usedAt() != null) {
      repository.revokeFamily(stored.familyId(), now);
      throw new InvalidRefreshTokenException("refresh token reused; session revoked");
    }
    if (!stored.expiresAt().isAfter(now)) {
      throw new InvalidRefreshTokenException("refresh token expired");
    }
    repository.markUsed(stored.id(), now);
    return issue(stored.accountId(), stored.familyId());
  }

  private TokenPair issue(UUID accountId, UUID familyId) {
    Instant issuedAt = clock.instant();
    JwtClaimsSet claims =
        JwtClaimsSet.builder()
            .issuer(properties.issuer())
            .subject(accountId.toString())
            .issuedAt(issuedAt)
            .expiresAt(issuedAt.plus(properties.accessTokenTtl()))
            .claim("typ", "access")
            .build();
    String accessToken =
        encoder
            .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
            .getTokenValue();

    String refreshToken = newRefreshToken();
    OffsetDateTime now = OffsetDateTime.ofInstant(issuedAt, ZoneOffset.UTC);
    repository.insertRefreshToken(
        accountId, familyId, hash(refreshToken), now, now.plus(properties.refreshTokenTtl()));
    return new TokenPair(
        accountId.toString(), accessToken, refreshToken, properties.accessTokenTtl().toSeconds());
  }

  private OffsetDateTime now() {
    return OffsetDateTime.now(clock).withOffsetSameInstant(ZoneOffset.UTC);
  }

  private static String newRefreshToken() {
    byte[] bytes = new byte[32];
    RANDOM.nextBytes(bytes);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  static byte[] hash(String token) {
    try {
      return MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException("SHA-256 is required on every Java platform", e);
    }
  }
}
