package com.chaupal.economy.rewards;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/** Binds the reward tables. */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(RewardSettings.class)
class EconomyConfiguration {}
