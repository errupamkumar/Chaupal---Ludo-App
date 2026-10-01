package com.chaupal.rules.testing;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Test access to the shared {@code rules-spec/} folder at the repository root (ADR-0007). */
public final class RulesSpec {

  public static final JsonMapper JSON = JsonMapper.builder().build();

  private RulesSpec() {}

  /** Walks up from the working directory until a folder containing {@code rules-spec} is found. */
  public static Path root() {
    for (Path dir = Path.of("").toAbsolutePath(); dir != null; dir = dir.getParent()) {
      Path candidate = dir.resolve("rules-spec");
      if (Files.isDirectory(candidate)) {
        return candidate;
      }
    }
    throw new IllegalStateException("rules-spec folder not found above the working directory");
  }

  public static JsonNode read(String first, String... more) {
    return read(root().resolve(Path.of(first, more)));
  }

  public static JsonNode read(Path file) {
    try {
      return JSON.readTree(Files.readString(file));
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  /** The JSON files in a rules-spec sub-folder, sorted by name. */
  public static List<Path> jsonFiles(String first, String... more) {
    try (Stream<Path> files = Files.list(root().resolve(Path.of(first, more)))) {
      return files.filter(f -> f.toString().endsWith(".json")).sorted().toList();
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }
}
