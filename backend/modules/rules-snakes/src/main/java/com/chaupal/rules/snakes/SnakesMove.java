package com.chaupal.rules.snakes;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;

/** A Snakes & Ladders move (§4): only {@code {"type":"roll"}}. */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
@JsonSubTypes({@JsonSubTypes.Type(value = SnakesMove.Roll.class, name = "roll")})
public sealed interface SnakesMove {

  /** Roll the die; the token moves by itself. */
  record Roll() implements SnakesMove {}
}
