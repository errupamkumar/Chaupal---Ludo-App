/**
 * Telemetry (NFR-Reliability): crash reports sent by the app and a public ping used by the app's
 * "test connection". Reports carry technical data only (no player id, name or game content) and are
 * purged after a retention period. Everything in sub-packages is internal.
 */
@ApplicationModule(displayName = "Telemetry")
@NullMarked
package com.chaupal.telemetry;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
