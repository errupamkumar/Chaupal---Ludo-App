package com.chaupal.match.live;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalStateException;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

@Tag("FR-07")
class MatchRedisStoreTest {

  @SuppressWarnings("unchecked")
  private final ValueOperations<String, String> values = mock(ValueOperations.class);

  private MatchRedisStore store() {
    StringRedisTemplate redis = mock(StringRedisTemplate.class);
    when(redis.opsForValue()).thenReturn(values);
    return new MatchRedisStore(redis);
  }

  @Test
  void retriesWhenARoomCodeIsAlreadyTaken() {
    when(values.setIfAbsent(anyString(), anyString(), any(Duration.class)))
        .thenReturn(false, false, true);
    assertThat(store().reserveRoomCode(UUID.randomUUID())).matches("\\d{6}");
  }

  @Test
  void givesUpAfterTooManyCollisions() {
    when(values.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(false);
    assertThatIllegalStateException().isThrownBy(() -> store().reserveRoomCode(UUID.randomUUID()));
  }
}
