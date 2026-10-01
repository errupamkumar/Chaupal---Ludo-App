/**
 * Game rules: the {@link com.chaupal.rules.GameRules} contract every game engine implements, the
 * seeded {@link com.chaupal.rules.Rng} and the {@link com.chaupal.rules.GameRegistry} that
 * discovers engines through {@link java.util.ServiceLoader}. Engines are pure, deterministic and
 * free of Spring, I/O and clocks. Normative rules: {@code rules-spec/} at the repository root.
 */
@ApplicationModule(displayName = "Rules (game engines)")
@NullMarked
package com.chaupal.rules;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
