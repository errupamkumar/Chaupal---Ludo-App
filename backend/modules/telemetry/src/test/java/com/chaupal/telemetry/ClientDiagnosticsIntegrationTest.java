package com.chaupal.telemetry;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.chaupal.platform.testing.PostgresContainer;
import com.chaupal.telemetry.crash.CrashReport;
import com.chaupal.telemetry.crash.CrashReportStore;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

/** Crash reports and the ping work without signing in, and cannot be abused (NFR-Reliability). */
@SpringBootTest(
    properties = {
      "chaupal.roles=api",
      "chaupal.telemetry.rate-limit.crash-batches-per-hour=3",
      "chaupal.telemetry.rate-limit.pings-per-minute=4"
    })
@AutoConfigureMockMvc
@Import(PostgresContainer.class)
@Tag("NFR-Reliability")
class ClientDiagnosticsIntegrationTest {

  @DynamicPropertySource
  static void secret(DynamicPropertyRegistry registry) {
    byte[] key = new byte[48];
    new SecureRandom().nextBytes(key);
    registry.add("chaupal.identity.jwt.secret", () -> Base64.getEncoder().encodeToString(key));
  }

  @Autowired private MockMvc mvc;
  @Autowired private CrashReportStore store;

  private static String report(String kind, String message) {
    return """
        {"occurredAt": 1790000000000, "kind": "%s", "fatal": true, "message": "%s",
         "stack": "at Board.render", "appVersion": "1.0.0", "osVersion": "8.0.0",
         "device": "Generic x86"}"""
        .formatted(kind, message);
  }

  @Test
  void answersThePingWithoutSigningIn() throws Exception {
    mvc.perform(get("/api/v1/ping").with(r -> withAddress(r, "10.0.0.1")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("ok"));
  }

  @Test
  void storesABatchOfCrashReports() throws Exception {
    Instant before = Instant.now().minusSeconds(1);
    String body = "{\"reports\": [" + report("native", "boom") + "," + report("js", "oops") + "]}";
    mvc.perform(
            post("/api/v1/crash-reports")
                .with(r -> withAddress(r, "10.0.0.2"))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isAccepted())
        .andExpect(jsonPath("$.accepted").value(2));
    assertThat(store.countReceivedSince(before)).isGreaterThanOrEqualTo(2);
  }

  @Test
  void rejectsMalformedReports() throws Exception {
    for (String body :
        List.of(
            "{\"reports\": []}",
            "{\"reports\": [" + report("kernel", "x") + "]}",
            "{\"reports\": [" + report("js", "") + "]}")) {
      mvc.perform(
              post("/api/v1/crash-reports")
                  .with(r -> withAddress(r, "10.0.0.3"))
                  .contentType(MediaType.APPLICATION_JSON)
                  .content(body))
          .andExpect(status().isBadRequest());
    }
  }

  @Test
  void limitsReportsPerAddressAndRejectsHugeBodies() throws Exception {
    String body = "{\"reports\": [" + report("js", "again") + "]}";
    for (int i = 0; i < 3; i++) {
      mvc.perform(
              post("/api/v1/crash-reports")
                  .with(r -> withAddress(r, "10.0.0.4"))
                  .contentType(MediaType.APPLICATION_JSON)
                  .content(body))
          .andExpect(status().isAccepted());
    }
    mvc.perform(
            post("/api/v1/crash-reports")
                .with(r -> withAddress(r, "10.0.0.4"))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isTooManyRequests());

    String huge = "{\"reports\": [" + report("js", "x".repeat(70_000)) + "]}";
    mvc.perform(
            post("/api/v1/crash-reports")
                .with(r -> withAddress(r, "10.0.0.5"))
                .contentType(MediaType.APPLICATION_JSON)
                .content(huge))
        .andExpect(status().is(413));
  }

  @Test
  void limitsPingsPerAddress() throws Exception {
    for (int i = 0; i < 4; i++) {
      mvc.perform(get("/api/v1/ping").with(r -> withAddress(r, "10.0.0.6")))
          .andExpect(status().isOk());
    }
    mvc.perform(get("/api/v1/ping").with(r -> withAddress(r, "10.0.0.6")))
        .andExpect(status().isTooManyRequests());
  }

  @Test
  void purgesOldReports() {
    Instant longAgo = Instant.parse("2020-01-01T00:00:00Z");
    store.saveAll(
        List.of(new CrashReport(longAgo, "js", false, "old", "", "0.1", "8", "Phone")), longAgo);
    assertThat(store.purgeReceivedBefore(Instant.parse("2021-01-01T00:00:00Z")))
        .isGreaterThanOrEqualTo(1);
    assertThat(store.countReceivedSince(longAgo.minusSeconds(1)))
        .isEqualTo(store.countReceivedSince(Instant.parse("2021-01-01T00:00:00Z")));
  }

  private static org.springframework.mock.web.MockHttpServletRequest withAddress(
      org.springframework.mock.web.MockHttpServletRequest request, String address) {
    request.setRemoteAddr(address);
    return request;
  }
}
