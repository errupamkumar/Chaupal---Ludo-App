package com.chaupal.identity.token;

/**
 * Tokens returned by sign-in and refresh.
 *
 * @param playerId the account the tokens belong to
 * @param accessToken short-lived JWT for API and WebSocket calls
 * @param refreshToken one-time token to obtain the next pair
 * @param expiresIn access token lifetime in seconds
 */
public record TokenPair(String playerId, String accessToken, String refreshToken, long expiresIn) {}
