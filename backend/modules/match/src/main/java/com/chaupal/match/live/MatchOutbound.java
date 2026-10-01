package com.chaupal.match.live;

import com.chaupal.identity.PlayerId;

/** Delivers protocol messages to connected players (implemented by the WebSocket adapter). */
public interface MatchOutbound {

  /** Sends to the player's live connection; silently dropped if the player is offline. */
  void send(PlayerId player, Envelope envelope);
}
