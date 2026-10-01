package com.chaupal.platform.testing;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.slf4j.LoggerFactory;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalManagementPort;
import org.springframework.context.annotation.Import;
import org.springframework.web.client.RestClient;

/**
 * Boots a deployable against real Postgres and Redis and checks the operational contract every app
 * must honour: liveness/readiness probes, Prometheus metrics and structured JSON logs.
 */
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = "management.server.port=0")
@Import(InfrastructureContainers.class)
@ExtendWith(OutputCaptureExtension.class)
@Tag("NFR-Reliability")
public abstract class DeployableSmokeTest {

  private final String applicationName;

  @LocalManagementPort private int managementPort;

  protected DeployableSmokeTest(String applicationName) {
    this.applicationName = applicationName;
  }

  @Test
  void livenessAndReadinessProbesAreUp() {
    assertThat(get("/actuator/health/liveness")).contains("\"status\":\"UP\"");
    assertThat(get("/actuator/health/readiness")).contains("\"status\":\"UP\"");
  }

  @Test
  void exposesPrometheusMetricsTaggedWithTheApplicationName() {
    assertThat(get("/actuator/prometheus"))
        .contains("jvm_threads_live_threads")
        .contains("application=\"" + applicationName + "\"");
  }

  @Test
  void writesStructuredJsonLogsNamingTheService(CapturedOutput output) {
    LoggerFactory.getLogger(DeployableSmokeTest.class).info("smoke-test-log-line");

    String line =
        output
            .getOut()
            .lines()
            .filter(l -> l.contains("smoke-test-log-line"))
            .findFirst()
            .orElseThrow();
    assertThat(line).startsWith("{").endsWith("}");
    assertThat(line).contains("\"service\":{\"name\":\"" + applicationName + "\"");
  }

  private String get(String path) {
    String body =
        RestClient.create("http://localhost:" + managementPort)
            .get()
            .uri(path)
            .retrieve()
            .body(String.class);
    assertThat(body).isNotNull();
    return body;
  }
}
