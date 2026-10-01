package com.chaupal.rules;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.ServiceLoader;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Discovers game engines on the classpath through {@link ServiceLoader}. A new game is a new module
 * that lists its {@link GameRules} in {@code META-INF/services/com.chaupal.rules.GameRules}; no
 * existing code changes (build prompt §4, FR-21).
 */
public final class GameRegistry {

  private final Map<String, GameRules<?, ?, ?, ?, ?>> games;

  public GameRegistry(Collection<? extends GameRules<?, ?, ?, ?, ?>> engines) {
    this.games =
        engines.stream().collect(Collectors.toUnmodifiableMap(GameRules::id, Function.identity()));
  }

  /** Every engine registered with the given class loader. */
  public static GameRegistry discover(ClassLoader classLoader) {
    List<GameRules<?, ?, ?, ?, ?>> engines =
        ServiceLoader.load(GameRules.class, classLoader).stream()
            .<GameRules<?, ?, ?, ?, ?>>map(ServiceLoader.Provider::get)
            .toList();
    return new GameRegistry(engines);
  }

  public Optional<GameRules<?, ?, ?, ?, ?>> find(String id) {
    return Optional.ofNullable(games.get(id));
  }

  public List<String> ids() {
    return games.keySet().stream().sorted().toList();
  }
}
