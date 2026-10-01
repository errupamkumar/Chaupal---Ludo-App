package com.chaupal.rules.ludo;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import java.util.List;

/** Events emitted by {@link LudoRules#apply} (§9). JSON names match RULES.md exactly. */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
@JsonSubTypes({
  @JsonSubTypes.Type(value = LudoEvent.Rolled.class, name = "rolled"),
  @JsonSubTypes.Type(value = LudoEvent.Forfeited.class, name = "forfeited"),
  @JsonSubTypes.Type(value = LudoEvent.NoMove.class, name = "noMove"),
  @JsonSubTypes.Type(value = LudoEvent.Entered.class, name = "entered"),
  @JsonSubTypes.Type(value = LudoEvent.Moved.class, name = "moved"),
  @JsonSubTypes.Type(value = LudoEvent.Captured.class, name = "captured"),
  @JsonSubTypes.Type(value = LudoEvent.ReachedHome.class, name = "reachedHome"),
  @JsonSubTypes.Type(value = LudoEvent.PlayerFinished.class, name = "playerFinished"),
  @JsonSubTypes.Type(value = LudoEvent.TurnChanged.class, name = "turnChanged"),
  @JsonSubTypes.Type(value = LudoEvent.GameOver.class, name = "gameOver")
})
public sealed interface LudoEvent {

  record Rolled(int player, int value) implements LudoEvent {}

  record Forfeited(int player) implements LudoEvent {}

  record NoMove(int player) implements LudoEvent {}

  record Entered(int player, int token) implements LudoEvent {}

  record Moved(int player, int token, int from, int to) implements LudoEvent {}

  /** {@code player} is the victim; {@code by} the capturing player. */
  record Captured(int player, int token, int by) implements LudoEvent {}

  record ReachedHome(int player, int token) implements LudoEvent {}

  record PlayerFinished(int player, int place) implements LudoEvent {}

  record TurnChanged(int player) implements LudoEvent {}

  record GameOver(List<Integer> ranking) implements LudoEvent {
    public GameOver {
      ranking = List.copyOf(ranking);
    }
  }
}
