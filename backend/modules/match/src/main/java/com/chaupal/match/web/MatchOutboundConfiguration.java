package com.chaupal.match.web;

import com.chaupal.match.live.MatchSettings;
import com.chaupal.rules.GameRegistry;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;
import tools.jackson.databind.json.JsonMapper;

/** Beans the match services need in every role: connections registry and game engines. */
@Configuration(proxyBeanMethods = false)
@EnableAsync
@EnableScheduling
@EnableConfigurationProperties(MatchSettings.class)
class MatchOutboundConfiguration {

  @Bean
  PlayerConnections playerConnections(JsonMapper json) {
    return new PlayerConnections(json);
  }

  /** Every game engine registered through ServiceLoader (adding a game edits no code here). */
  @Bean
  GameRegistry gameRegistry() {
    return GameRegistry.discover(GameRegistry.class.getClassLoader());
  }
}
