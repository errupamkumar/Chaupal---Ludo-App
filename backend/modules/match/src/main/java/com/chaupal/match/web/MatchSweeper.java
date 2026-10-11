package com.chaupal.match.web;

import com.chaupal.match.live.MatchService;
import com.chaupal.platform.runtime.ConditionalOnDeploymentRole;
import com.chaupal.platform.runtime.DeploymentRole;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Runs match housekeeping (computer turns, turn timers, quick-match bot fill, idle and stale rooms)
 * on the realtime node, a few times a second so the computer's pauses feel natural.
 */
@Component
@ConditionalOnDeploymentRole(DeploymentRole.REALTIME)
class MatchSweeper {

  private final MatchService matches;

  MatchSweeper(MatchService matches) {
    this.matches = matches;
  }

  @Scheduled(fixedDelayString = "${chaupal.match.sweep-interval:250ms}")
  void sweep() {
    matches.sweep();
  }
}
