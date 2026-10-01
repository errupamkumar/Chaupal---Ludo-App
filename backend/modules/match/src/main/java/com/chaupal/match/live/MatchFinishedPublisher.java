package com.chaupal.match.live;

import com.chaupal.match.MatchFinished;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Publishes {@link MatchFinished} inside a transaction so Spring Modulith records it in the outbox
 * table before listeners run (ADR-0006): a crash cannot lose a finished match.
 */
@Component
class MatchFinishedPublisher {

  private final ApplicationEventPublisher events;

  MatchFinishedPublisher(ApplicationEventPublisher events) {
    this.events = events;
  }

  @Transactional
  public void publish(MatchFinished finished) {
    events.publishEvent(finished);
  }
}
