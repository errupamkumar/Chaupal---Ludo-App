package com.chaupal.identity.token;

/** The refresh token is unknown, expired, revoked or already used. */
public class InvalidRefreshTokenException extends RuntimeException {

  private static final long serialVersionUID = 1L;

  public InvalidRefreshTokenException(String reason) {
    super(reason);
  }
}
