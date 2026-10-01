/**
 * Shared kernel used by every bounded context: deployment roles, time and cross-cutting defaults.
 * It must not depend on any other Chaupal module.
 */
@ApplicationModule(displayName = "Platform (shared kernel)", type = ApplicationModule.Type.OPEN)
@NullMarked
package com.chaupal.platform;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
