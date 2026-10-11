package com.chaupal.match.web;

import com.chaupal.match.live.MatchService;
import com.chaupal.platform.runtime.ConditionalOnDeploymentRole;
import com.chaupal.platform.runtime.DeploymentRole;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * After a restart (deploy or crash) the realtime node rebuilds running matches from Redis before
 * players reconnect, so a server crash costs them a few seconds, not their match (FR-08).
 */
@Component
@ConditionalOnDeploymentRole(DeploymentRole.REALTIME)
class MatchRecovery {

  private static final Logger log = LoggerFactory.getLogger(MatchRecovery.class);

  private final MatchService matches;

  MatchRecovery(MatchService matches) {
    this.matches = matches;
  }

  @EventListener(ApplicationReadyEvent.class)
  void recover() {
    try {
      matches.recover();
    } catch (RuntimeException e) {
      // Redis down at start-up: new matches still work; the old ones expire with their snapshots.
      log.error("could not restore matches from Redis", e);
    }
  }
}
