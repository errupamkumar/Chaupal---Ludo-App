package com.chaupal.telemetry.web;

import com.chaupal.platform.runtime.ConditionalOnDeploymentRole;
import com.chaupal.platform.runtime.DeploymentRole;
import java.time.Clock;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;

/** Web adapters of telemetry for the API role. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnDeploymentRole(DeploymentRole.API)
class TelemetryWebConfiguration {

  @Bean
  FilterRegistrationBean<ClientDiagnosticsLimitFilter> clientDiagnosticsLimitFilter(
      @Value("${chaupal.telemetry.rate-limit.crash-batches-per-hour:20}") int crashesPerHour,
      @Value("${chaupal.telemetry.rate-limit.pings-per-minute:30}") int pingsPerMinute,
      Clock clock) {
    FilterRegistrationBean<ClientDiagnosticsLimitFilter> registration =
        new FilterRegistrationBean<>(
            new ClientDiagnosticsLimitFilter(crashesPerHour, pingsPerMinute, clock));
    registration.setOrder(Ordered.HIGHEST_PRECEDENCE);
    return registration;
  }
}
