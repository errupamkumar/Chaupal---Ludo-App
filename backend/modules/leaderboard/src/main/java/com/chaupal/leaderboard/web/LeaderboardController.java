package com.chaupal.leaderboard.web;

import com.chaupal.identity.CurrentPlayer;
import com.chaupal.identity.PlayerId;
import com.chaupal.leaderboard.weekly.Profiles;
import com.chaupal.leaderboard.weekly.WeeklyBoard;
import com.chaupal.platform.runtime.ConditionalOnDeploymentRole;
import com.chaupal.platform.runtime.DeploymentRole;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The weekly leaderboard and the name a player shows on it (FR-14). Signed-in players only. */
@RestController
@RequestMapping("/api/v1")
@Validated
@ConditionalOnDeploymentRole(DeploymentRole.API)
class LeaderboardController {

  static final int MAX_ROWS = 100;

  private final WeeklyBoard board;
  private final Profiles profiles;
  private final Clock clock;

  LeaderboardController(WeeklyBoard board, Profiles profiles, Clock clock) {
    this.board = board;
    this.profiles = profiles;
    this.clock = clock;
  }

  /** Sets the name and avatar shown on leaderboards (cleaned; unsuitable names show as blank). */
  @PutMapping("/profile")
  ProfileView saveProfile(Principal principal, @Valid @RequestBody ProfileRequest request) {
    Profiles.Shown shown =
        profiles.save(
            CurrentPlayer.of(principal), request.name(), request.avatar(), clock.instant());
    return new ProfileView(shown.name(), shown.avatar());
  }

  /** This week's top players and the caller's own place. */
  @GetMapping("/leaderboard/weekly")
  BoardView weekly(Principal principal, @RequestParam(defaultValue = "50") int limit) {
    PlayerId me = CurrentPlayer.of(principal);
    List<WeeklyBoard.Entry> top = board.top(Math.min(Math.max(limit, 1), MAX_ROWS));
    WeeklyBoard.Entry mine = board.rankOf(me);
    List<UUID> ids =
        new java.util.ArrayList<>(top.stream().map(WeeklyBoard.Entry::player).toList());
    ids.add(me.value());
    Map<UUID, Profiles.Shown> shown = profiles.find(ids);
    List<Row> rows = top.stream().map(e -> Row.of(e, shown.get(e.player()), me)).toList();
    return new BoardView(
        board.currentWeekLabel(),
        rows,
        mine == null ? null : Row.of(mine, shown.get(me.value()), me));
  }

  /** Request body of {@code PUT /api/v1/profile}. */
  record ProfileRequest(
      @NotNull @Size(max = 64) String name, @NotNull @Size(max = 32) String avatar) {}

  /** What the leaderboard will show. */
  record ProfileView(String name, String avatar) {}

  /** One row of the board. */
  record Row(int rank, String name, String avatar, long wins, boolean you) {
    static Row of(WeeklyBoard.Entry entry, Profiles.@Nullable Shown shown, PlayerId me) {
      return new Row(
          entry.rank(),
          shown == null ? "" : shown.name(),
          shown == null ? "🙂" : shown.avatar(),
          entry.wins(),
          entry.player().equals(me.value()));
    }
  }

  /** Response of {@code GET /api/v1/leaderboard/weekly}. */
  record BoardView(String week, List<Row> top, @Nullable Row you) {}
}
