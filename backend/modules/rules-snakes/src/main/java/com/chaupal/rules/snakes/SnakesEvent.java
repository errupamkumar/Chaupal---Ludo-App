package com.chaupal.rules.snakes;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import java.util.List;

/** Events emitted by {@link SnakesRules#apply} (§8). JSON names match RULES.md exactly. */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
@JsonSubTypes({
  @JsonSubTypes.Type(value = SnakesEvent.Rolled.class, name = "rolled"),
  @JsonSubTypes.Type(value = SnakesEvent.NoMove.class, name = "noMove"),
  @JsonSubTypes.Type(value = SnakesEvent.Moved.class, name = "moved"),
  @JsonSubTypes.Type(value = SnakesEvent.Climbed.class, name = "climbed"),
  @JsonSubTypes.Type(value = SnakesEvent.Bitten.class, name = "bitten"),
  @JsonSubTypes.Type(value = SnakesEvent.PlayerFinished.class, name = "playerFinished"),
  @JsonSubTypes.Type(value = SnakesEvent.TurnChanged.class, name = "turnChanged"),
  @JsonSubTypes.Type(value = SnakesEvent.GameOver.class, name = "gameOver")
})
public sealed interface SnakesEvent {

  record Rolled(int player, int value) implements SnakesEvent {}

  record NoMove(int player) implements SnakesEvent {}

  record Moved(int player, int from, int to) implements SnakesEvent {}

  record Climbed(int player, int from, int to) implements SnakesEvent {}

  record Bitten(int player, int from, int to) implements SnakesEvent {}

  record PlayerFinished(int player, int place) implements SnakesEvent {}

  record TurnChanged(int player) implements SnakesEvent {}

  record GameOver(List<Integer> ranking) implements SnakesEvent {
    public GameOver {
      ranking = List.copyOf(ranking);
    }
  }
}
