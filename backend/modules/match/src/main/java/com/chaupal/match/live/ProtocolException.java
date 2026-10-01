package com.chaupal.match.live;

/** A client request that cannot be served; sent back as an {@code error} message. */
public class ProtocolException extends RuntimeException {

  private static final long serialVersionUID = 1L;

  /** Stable, documented error codes (docs/api/asyncapi.yaml). */
  public enum Code {
    BAD_REQUEST,
    UNKNOWN_GAME,
    INVALID_CONFIG,
    ROOM_NOT_FOUND,
    ROOM_FULL,
    NOT_IN_MATCH,
    NOT_STARTED,
    STALE_SEQ,
    ILLEGAL_MOVE,
    RATE_LIMITED,
    JOIN_LOCKED,
    ROOM_EXPIRED,
    INTERNAL
  }

  private final Code code;

  public ProtocolException(Code code, String message) {
    super(message);
    this.code = code;
  }

  public Code code() {
    return code;
  }
}
