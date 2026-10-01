package com.chaupal.match.web;

import com.chaupal.match.live.MatchService;
import com.chaupal.match.live.MatchSettings;
import com.chaupal.platform.runtime.ConditionalOnDeploymentRole;
import com.chaupal.platform.runtime.DeploymentRole;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.server.standard.ServletServerContainerFactoryBean;
import tools.jackson.databind.json.JsonMapper;

/** The match WebSocket endpoint {@code /ws/v1} (REALTIME role only). */
@Configuration(proxyBeanMethods = false)
@EnableWebSocket
@ConditionalOnDeploymentRole(DeploymentRole.REALTIME)
class MatchWebSocketConfiguration implements WebSocketConfigurer {

  /** Protocol messages are small; anything larger is rejected (DoS protection). */
  static final int MAX_MESSAGE_BYTES = 8 * 1024;

  private final MatchService matches;
  private final PlayerConnections connections;
  private final JsonMapper json;
  private final MatchSettings settings;
  private final Clock clock;

  MatchWebSocketConfiguration(
      MatchService matches,
      PlayerConnections connections,
      JsonMapper json,
      MatchSettings settings,
      Clock clock) {
    this.matches = matches;
    this.connections = connections;
    this.json = json;
    this.settings = settings;
    this.clock = clock;
  }

  @Override
  public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
    // Native app clients send no Origin header; browsers from other origins are refused.
    registry.addHandler(
        new MatchWebSocketHandler(matches, connections, json, settings, clock), "/ws/v1");
  }

  @Bean
  ServletServerContainerFactoryBean webSocketContainer() {
    ServletServerContainerFactoryBean container = new ServletServerContainerFactoryBean();
    container.setMaxTextMessageBufferSize(MAX_MESSAGE_BYTES);
    container.setMaxSessionIdleTimeout(120_000L);
    return container;
  }

  @Bean
  Gauge activeWebSocketConnections(MeterRegistry meters) {
    return Gauge.builder("chaupal.websocket.connections", connections, PlayerConnections::count)
        .description("Open player WebSocket connections on this node (HPA metric)")
        .register(meters);
  }
}
