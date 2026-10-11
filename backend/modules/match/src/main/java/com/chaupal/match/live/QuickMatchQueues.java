package com.chaupal.match.live;

import com.chaupal.identity.PlayerId;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.locks.ReentrantLock;

/**
 * Players waiting for quick matches, one queue per table (FR-07 matchmaking). A player waits in at
 * most one queue. Thread-safe; the lock is held only while lists change, never while messages are
 * sent or matches start.
 */
final class QuickMatchQueues {

  /** A player waiting for a quick match. */
  record Waiting(PlayerId player, SeatProfile profile, Instant since) {}

  /** What happened when someone joined: a full table to start, or the queue to tell. */
  record Joined(List<Waiting> table, List<Waiting> stillWaiting) {
    boolean full() {
      return !table.isEmpty();
    }
  }

  /** A table whose first player waited too long: it starts with computers in the empty seats. */
  record Due(String presetId, List<Waiting> players) {}

  private final ReentrantLock lock = new ReentrantLock();
  private final Map<String, List<Waiting>> queues = new HashMap<>(); // guarded by lock
  private final Map<PlayerId, String> queuedIn = new HashMap<>(); // guarded by lock

  /** Adds the player (leaving any other queue); takes a full table out if there is one now. */
  Joined join(String presetId, int capacity, PlayerId player, SeatProfile profile, Instant now) {
    lock.lock();
    try {
      remove(player);
      List<Waiting> queue = queues.computeIfAbsent(presetId, id -> new ArrayList<>());
      queue.add(new Waiting(player, profile, now));
      queuedIn.put(player, presetId);
      if (queue.size() < capacity) {
        return new Joined(List.of(), List.copyOf(queue));
      }
      List<Waiting> table = List.copyOf(queue.subList(0, capacity));
      queue.subList(0, capacity).clear();
      table.forEach(w -> queuedIn.remove(w.player()));
      return new Joined(table, List.copyOf(queue));
    } finally {
      lock.unlock();
    }
  }

  void leave(PlayerId player) {
    lock.lock();
    try {
      remove(player);
    } finally {
      lock.unlock();
    }
  }

  /** Takes out every queue whose first player has waited at least {@code wait}. */
  List<Due> due(Instant now, Duration wait) {
    List<Due> due = new ArrayList<>();
    lock.lock();
    try {
      for (Map.Entry<String, List<Waiting>> entry : queues.entrySet()) {
        List<Waiting> queue = entry.getValue();
        if (!queue.isEmpty() && !now.isBefore(queue.get(0).since().plus(wait))) {
          List<Waiting> players = List.copyOf(queue);
          queue.clear();
          players.forEach(w -> queuedIn.remove(w.player()));
          due.add(new Due(entry.getKey(), players));
        }
      }
    } finally {
      lock.unlock();
    }
    return due;
  }

  int size() {
    lock.lock();
    try {
      return queuedIn.size();
    } finally {
      lock.unlock();
    }
  }

  /** Call with the lock held. */
  private void remove(PlayerId player) {
    String presetId = queuedIn.remove(player);
    if (presetId != null) {
      List<Waiting> queue = queues.get(presetId);
      if (queue != null) {
        queue.removeIf(w -> w.player().equals(player));
      }
    }
  }
}
