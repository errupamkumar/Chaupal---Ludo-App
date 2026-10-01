package com.chaupal.platform.runtime;

/**
 * A role that a Chaupal process plays. One codebase is deployed as three apps, each enabling one
 * role; local development can enable all of them in one process (ADR-0003).
 */
public enum DeploymentRole {
  /** REST APIs: auth, profile, social, shop, village, config, admin. */
  API,
  /** WebSocket match server: matchmaking, rooms, turn engine, presence. */
  REALTIME,
  /** Async jobs: outbox relay, leaderboard rollups, purchase verification, data deletion. */
  WORKER;

  /** Property listing the roles a process plays, e.g. {@code chaupal.roles=api,worker}. */
  public static final String PROPERTY = "chaupal.roles";
}
