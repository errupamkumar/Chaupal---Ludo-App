package com.chaupal.telemetry.crash;

import com.chaupal.platform.runtime.ConditionalOnDeploymentRole;
import com.chaupal.platform.runtime.DeploymentRole;
import java.time.Clock;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Deletes crash reports after the retention period (DPDP: keep data no longer than needed). */
@Component
@ConditionalOnDeploymentRole(DeploymentRole.WORKER)
class CrashReportPurge {

  private static final Logger log = LoggerFactory.getLogger(CrashReportPurge.class);

  private final CrashReportStore store;
  private final Clock clock;
  private final Duration retention;

  CrashReportPurge(
      CrashReportStore store,
      Clock clock,
      @Value("${chaupal.telemetry.crash-retention:30d}") Duration retention) {
    this.store = store;
    this.clock = clock;
    this.retention = retention;
  }

  @Scheduled(cron = "${chaupal.telemetry.purge-cron:0 15 3 * * *}")
  void purge() {
    int deleted = store.purgeReceivedBefore(clock.instant().minus(retention));
    log.info("purged {} crash reports older than {}", deleted, retention);
  }
}
