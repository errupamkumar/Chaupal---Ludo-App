package com.chaupal.platform.runtime;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.springframework.context.annotation.Conditional;

/**
 * Registers the annotated bean only when the process plays the given role (see {@link
 * DeploymentRole#PROPERTY}). Use it on adapters: REST controllers, WebSocket handlers, schedulers.
 */
@Target({ElementType.TYPE, ElementType.METHOD})
@Retention(RetentionPolicy.RUNTIME)
@Documented
@Conditional(OnDeploymentRoleCondition.class)
public @interface ConditionalOnDeploymentRole {
  DeploymentRole value();
}
