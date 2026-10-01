package com.chaupal.rules.ludo;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;

/** A Ludo move (§4): {@code {"type":"roll"}} or {@code {"type":"move","token":i}}. */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
@JsonSubTypes({
  @JsonSubTypes.Type(value = LudoMove.Roll.class, name = "roll"),
  @JsonSubTypes.Type(value = LudoMove.MoveToken.class, name = "move")
})
public sealed interface LudoMove {

  /** Roll the die. */
  record Roll() implements LudoMove {}

  /** Move one token by the rolled value. */
  record MoveToken(int token) implements LudoMove {}
}
