package com.chaupal.platform.runtime;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

class ConditionalOnDeploymentRoleTest {

  private final ApplicationContextRunner runner =
      new ApplicationContextRunner().withUserConfiguration(RoleBeans.class);

  @Test
  void registersOnlyTheBeansOfTheConfiguredRole() {
    runner
        .withPropertyValues("chaupal.roles=api")
        .run(
            context -> {
              assertThat(context).hasBean("apiAdapter");
              assertThat(context).doesNotHaveBean("realtimeAdapter");
              assertThat(context).doesNotHaveBean("workerAdapter");
            });
  }

  @Test
  void supportsSeveralRolesInOneProcessWithRelaxedCase() {
    runner
        .withPropertyValues("chaupal.roles=REALTIME, worker")
        .run(
            context -> {
              assertThat(context).doesNotHaveBean("apiAdapter");
              assertThat(context).hasBean("realtimeAdapter");
              assertThat(context).hasBean("workerAdapter");
            });
  }

  @Test
  void registersNoRoleBeansWhenNoRoleIsConfigured() {
    runner.run(
        context -> {
          assertThat(context).doesNotHaveBean("apiAdapter");
          assertThat(context).doesNotHaveBean("realtimeAdapter");
          assertThat(context).doesNotHaveBean("workerAdapter");
        });
  }

  @Test
  void failsStartupOnAnUnknownRole() {
    runner
        .withPropertyValues("chaupal.roles=api,billing")
        .run(context -> assertThat(context).hasFailed());
  }

  @Configuration(proxyBeanMethods = false)
  static class RoleBeans {

    @Bean
    @ConditionalOnDeploymentRole(DeploymentRole.API)
    String apiAdapter() {
      return "api";
    }

    @Bean
    @ConditionalOnDeploymentRole(DeploymentRole.REALTIME)
    String realtimeAdapter() {
      return "realtime";
    }

    @Bean
    @ConditionalOnDeploymentRole(DeploymentRole.WORKER)
    String workerAdapter() {
      return "worker";
    }
  }
}
