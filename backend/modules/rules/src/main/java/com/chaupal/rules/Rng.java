package com.chaupal.rules;

import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.regex.Pattern;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * HMAC-SHA256 counter-mode RNG ({@code rules-spec/rng/RNG.md}, ADR-0007). The state is an immutable
 * value carried inside the game state, so engines stay pure and every match can be replayed from
 * its seed.
 *
 * @param seed 64 lowercase hex characters (32 bytes)
 * @param counter number of 32-bit words drawn so far
 */
public record Rng(String seed, long counter) {

  private static final Pattern SEED = Pattern.compile("[0-9a-f]{64}");
  private static final int WORDS_PER_BLOCK = 8;
  private static final long TWO_32 = 1L << 32;
  private static final SecureRandom SEED_SOURCE = new SecureRandom();

  public Rng {
    if (!SEED.matcher(seed).matches()) {
      throw new IllegalArgumentException("seed must be 64 lowercase hex characters");
    }
    if (counter < 0) {
      throw new IllegalArgumentException("counter must not be negative");
    }
  }

  public static Rng of(String seed) {
    return new Rng(seed, 0);
  }

  /** A new unpredictable seed for an online match; it stays on the server until the match ends. */
  public static String newSeed() {
    byte[] bytes = new byte[32];
    SEED_SOURCE.nextBytes(bytes);
    return HexFormat.of().formatHex(bytes);
  }

  /** A drawn value together with the RNG state after drawing it. */
  public record Draw(long value, Rng next) {}

  /** The next unsigned 32-bit word. */
  public Draw nextWord() {
    long block = counter / WORDS_PER_BLOCK;
    int index = (int) (counter % WORDS_PER_BLOCK);
    long word = Integer.toUnsignedLong(ByteBuffer.wrap(hmac(block)).getInt(4 * index));
    return new Draw(word, new Rng(seed, counter + 1));
  }

  /** Uniform integer in {@code [0, n)} by rejection sampling. */
  public Draw uniform(long n) {
    if (n < 1 || n > TWO_32) {
      throw new IllegalArgumentException("bound must be in [1, 2^32], got " + n);
    }
    long limit = TWO_32 - (TWO_32 % n);
    Draw draw = nextWord();
    while (draw.value() >= limit) {
      draw = draw.next().nextWord();
    }
    return new Draw(draw.value() % n, draw.next());
  }

  /** A six-sided die: 1..6. */
  public Draw rollDie() {
    Draw draw = uniform(6);
    return new Draw(draw.value() + 1, draw.next());
  }

  private byte[] hmac(long block) {
    try {
      Mac mac = Mac.getInstance("HmacSHA256");
      mac.init(new SecretKeySpec(HexFormat.of().parseHex(seed), "HmacSHA256"));
      return mac.doFinal(ByteBuffer.allocate(Long.BYTES).putLong(block).array());
    } catch (GeneralSecurityException e) {
      throw new IllegalStateException("HmacSHA256 is required on every Java platform", e);
    }
  }
}
