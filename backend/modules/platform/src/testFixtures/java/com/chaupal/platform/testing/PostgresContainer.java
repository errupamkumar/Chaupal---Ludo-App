package com.chaupal.platform.testing;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/** PostgreSQL for integration tests of modules that use only the database. */
@TestConfiguration(proxyBeanMethods = false)
public class PostgresContainer {

  /** Same major version as docker-compose and production. */
  public static final String IMAGE = "postgres:16-alpine";

  @Bean
  @ServiceConnection
  PostgreSQLContainer postgres() {
    return new PostgreSQLContainer(DockerImageName.parse(IMAGE));
  }
}
