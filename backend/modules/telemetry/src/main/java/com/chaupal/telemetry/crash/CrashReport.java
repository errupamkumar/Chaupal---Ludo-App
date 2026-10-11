package com.chaupal.telemetry.crash;

import java.time.Instant;

/**
 * One crash as reported by the app: what kind, whether the app died, the error and where, and the
 * app and device versions needed to reproduce it.
 */
public record CrashReport(
    Instant occurredAt,
    String kind,
    boolean fatal,
    String message,
    String stack,
    String appVersion,
    String osVersion,
    String device) {}
