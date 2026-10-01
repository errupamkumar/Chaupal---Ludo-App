package com.chaupal.rules;

/** House rules violate the game's JSON Schema in {@code rules-spec/<game>/}. */
public class InvalidConfigException extends RuntimeException {

  private static final long serialVersionUID = 1L;

  public InvalidConfigException(String message) {
    super(message);
  }
}
