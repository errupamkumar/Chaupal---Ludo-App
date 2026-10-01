/**
 * In-process rate limiters for per-node protection (sign-in per IP, WebSocket messages per session,
 * failed room joins per player). Cluster-wide limits at the ingress come with the Helm charts
 * (follow-up F-04).
 */
@NullMarked
package com.chaupal.platform.ratelimit;

import org.jspecify.annotations.NullMarked;
