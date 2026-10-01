package com.chaupal.platform.testing;

import com.redis.testcontainers.RedisContainer;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * Postgres and Redis for integration tests, wired into Spring through {@link ServiceConnection}.
 * Image tags match docker-compose so tests run against the same versions as local and prod.
 */
@TestConfiguration(proxyBeanMethods = false)
public class InfrastructureContainers {

  public static final String POSTGRES_IMAGE = "postgres:16-alpine";
  public static final String REDIS_IMAGE = "redis:7-alpine";

  @Bean
  @ServiceConnection
  PostgreSQLContainer postgres() {
    return new PostgreSQLContainer(DockerImageName.parse(POSTGRES_IMAGE));
  }

  @Bean
  @ServiceConnection
  RedisContainer redis() {
    return new RedisContainer(DockerImageName.parse(REDIS_IMAGE));
  }
}
