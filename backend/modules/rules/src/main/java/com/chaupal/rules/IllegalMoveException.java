package com.chaupal.rules;

/** A move is not legal for the current player; the state was not changed. */
public class IllegalMoveException extends RuntimeException {

  private static final long serialVersionUID = 1L;

  public IllegalMoveException(String message) {
    super(message);
  }
}
