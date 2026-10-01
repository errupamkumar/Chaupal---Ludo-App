package com.chaupal.identity.web;

import com.chaupal.platform.runtime.ConditionalOnDeploymentRole;
import com.chaupal.platform.runtime.DeploymentRole;
import java.time.Clock;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;

/** Web adapters of identity for the API role. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnDeploymentRole(DeploymentRole.API)
class IdentityWebConfiguration {

  @Bean
  FilterRegistrationBean<SignInRateLimitFilter> signInRateLimitFilter(
      @Value("${chaupal.identity.rate-limit.guest-per-minute:120}") int guestPerMinute,
      @Value("${chaupal.identity.rate-limit.refresh-per-minute:600}") int refreshPerMinute,
      Clock clock) {
    FilterRegistrationBean<SignInRateLimitFilter> registration =
        new FilterRegistrationBean<>(
            new SignInRateLimitFilter(guestPerMinute, refreshPerMinute, clock));
    registration.setOrder(Ordered.HIGHEST_PRECEDENCE);
    return registration;
  }
}
