/**
 * Identity (FR-01): guest accounts, short-lived JWT access tokens and rotating refresh tokens with
 * reuse detection. The public API is {@link com.chaupal.identity.PlayerId} and {@link
 * com.chaupal.identity.CurrentPlayer}; everything in sub-packages is internal.
 */
@ApplicationModule(displayName = "Identity")
@NullMarked
package com.chaupal.identity;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
