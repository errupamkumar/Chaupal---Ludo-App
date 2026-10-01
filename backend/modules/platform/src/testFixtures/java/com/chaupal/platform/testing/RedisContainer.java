package com.chaupal.platform.testing;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.utility.DockerImageName;

/** Redis for integration tests of modules that keep live state in Redis. */
@TestConfiguration(proxyBeanMethods = false)
public class RedisContainer {

  /** Same major version as docker-compose and production. */
  public static final String IMAGE = "redis:7-alpine";

  @Bean
  @ServiceConnection
  com.redis.testcontainers.RedisContainer redis() {
    return new com.redis.testcontainers.RedisContainer(DockerImageName.parse(IMAGE));
  }
}
