package com.chaupal.match.web;

import com.chaupal.match.live.MatchService;
import com.chaupal.platform.runtime.ConditionalOnDeploymentRole;
import com.chaupal.platform.runtime.DeploymentRole;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Runs match housekeeping (turn timers, idle and stale rooms) on the realtime node. */
@Component
@ConditionalOnDeploymentRole(DeploymentRole.REALTIME)
class MatchSweeper {

  private final MatchService matches;

  MatchSweeper(MatchService matches) {
    this.matches = matches;
  }

  @Scheduled(fixedDelayString = "${chaupal.match.sweep-interval:1s}")
  void sweep() {
    matches.sweep();
  }
}
