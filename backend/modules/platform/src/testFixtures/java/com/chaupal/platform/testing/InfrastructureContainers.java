package com.chaupal.platform.testing;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Import;

/**
 * Postgres and Redis for integration tests of whole deployables, wired into Spring through
 * {@code @ServiceConnection}. Image tags match docker-compose.
 */
@TestConfiguration(proxyBeanMethods = false)
@Import({PostgresContainer.class, RedisContainer.class})
public class InfrastructureContainers {}
