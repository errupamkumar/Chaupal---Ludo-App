package com.chaupal.identity;

import java.util.UUID;

/** The stable, non-personal identifier of a player account. */
public record PlayerId(UUID value) {

  public static PlayerId parse(String value) {
    return new PlayerId(UUID.fromString(value));
  }

  @Override
  public String toString() {
    return value.toString();
  }
}
