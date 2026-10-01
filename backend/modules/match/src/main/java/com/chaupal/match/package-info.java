/**
 * Match (FR-07, FR-08, CR-8): private rooms by 6-digit code and server-authoritative turns over the
 * WebSocket protocol in {@code docs/api/asyncapi.yaml}. The public API is the {@link
 * com.chaupal.match.MatchFinished} event; everything in sub-packages is internal.
 */
@ApplicationModule(displayName = "Match")
@NullMarked
package com.chaupal.match;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
