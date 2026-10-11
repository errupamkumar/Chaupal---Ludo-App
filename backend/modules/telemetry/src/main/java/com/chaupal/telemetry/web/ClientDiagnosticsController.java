package com.chaupal.telemetry.web;

import com.chaupal.platform.runtime.ConditionalOnDeploymentRole;
import com.chaupal.platform.runtime.DeploymentRole;
import com.chaupal.telemetry.crash.CrashReport;
import com.chaupal.telemetry.crash.CrashReportStore;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public endpoints the app calls before or without signing in: a ping for "test connection", and
 * crash reports (they may describe a crash during sign-in itself). Both are limited per network
 * address by {@link ClientDiagnosticsLimitFilter}.
 */
@RestController
@RequestMapping("/api/v1")
@ConditionalOnDeploymentRole(DeploymentRole.API)
class ClientDiagnosticsController {

  static final int MAX_REPORTS = 10;

  private final CrashReportStore store;
  private final MeterRegistry meters;
  private final Clock clock;

  ClientDiagnosticsController(CrashReportStore store, MeterRegistry meters, Clock clock) {
    this.store = store;
    this.meters = meters;
    this.clock = clock;
  }

  /** Whether the server answers; no data about the caller is kept. */
  @GetMapping("/ping")
  Map<String, String> ping() {
    return Map.of("status", "ok", "service", "chaupal");
  }

  /** Stores a batch of crash reports from one device. */
  @PostMapping("/crash-reports")
  @ResponseStatus(HttpStatus.ACCEPTED)
  Map<String, Integer> crashReports(@Valid @RequestBody CrashReportBatch batch) {
    Instant now = clock.instant();
    List<CrashReport> reports = batch.reports().stream().map(r -> r.toReport(now)).toList();
    store.saveAll(reports, now);
    for (CrashReport report : reports) {
      meters
          .counter(
              "chaupal.crash.reports",
              "kind",
              report.kind(),
              "fatal",
              String.valueOf(report.fatal()))
          .increment();
    }
    return Map.of("accepted", reports.size());
  }

  /** Request body of {@code POST /api/v1/crash-reports}. */
  record CrashReportBatch(@NotNull @Size(min = 1, max = MAX_REPORTS) List<@Valid Item> reports) {}

  /** One report as sent by the app; sizes match what the app keeps. */
  record Item(
      @NotNull @Positive Long occurredAt,
      @NotNull @Pattern(regexp = "js|native|render") String kind,
      @NotNull Boolean fatal,
      @NotBlank @Size(max = 500) String message,
      @NotNull @Size(max = 16_000) String stack,
      @NotBlank @Size(max = 32) String appVersion,
      @NotBlank @Size(max = 32) String osVersion,
      @NotBlank @Size(max = 80) String device) {

    /** The report, with a clock-skewed or future time replaced by the time it arrived. */
    CrashReport toReport(Instant receivedAt) {
      Instant at = Instant.ofEpochMilli(occurredAt);
      return new CrashReport(
          at.isAfter(receivedAt) ? receivedAt : at,
          kind,
          fatal,
          message,
          stack,
          appVersion,
          osVersion,
          device);
    }
  }
}
