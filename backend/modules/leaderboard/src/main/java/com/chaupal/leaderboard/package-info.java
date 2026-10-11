/**
 * Leaderboard (FR-14): weekly wins of online matches (India weeks, in Redis sorted sets) and the
 * display name and avatar each player chose to show. Village, pincode and district boards follow
 * with Mera Gaon. Everything in sub-packages is internal.
 */
@ApplicationModule(displayName = "Leaderboard")
@NullMarked
package com.chaupal.leaderboard;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
