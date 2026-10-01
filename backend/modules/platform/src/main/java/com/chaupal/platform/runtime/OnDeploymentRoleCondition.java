package com.chaupal.platform.runtime;

import java.util.Set;
import org.springframework.boot.context.properties.bind.BindResult;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.context.annotation.Condition;
import org.springframework.context.annotation.ConditionContext;
import org.springframework.core.type.AnnotatedTypeMetadata;

/** Matches when {@link DeploymentRole#PROPERTY} contains the role named on the annotation. */
final class OnDeploymentRoleCondition implements Condition {

  @Override
  public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
    DeploymentRole required =
        metadata
            .getAnnotations()
            .get(ConditionalOnDeploymentRole.class)
            .getEnum("value", DeploymentRole.class);
    BindResult<Set<DeploymentRole>> active =
        Binder.get(context.getEnvironment())
            .bind(DeploymentRole.PROPERTY, Bindable.setOf(DeploymentRole.class));
    return active.isBound() && active.get().contains(required);
  }
}
