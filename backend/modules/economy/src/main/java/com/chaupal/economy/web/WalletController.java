package com.chaupal.economy.web;

import com.chaupal.economy.Wallet;
import com.chaupal.economy.ledger.Ledger;
import com.chaupal.economy.rewards.DailyRewards;
import com.chaupal.identity.CurrentPlayer;
import com.chaupal.identity.PlayerId;
import com.chaupal.platform.runtime.ConditionalOnDeploymentRole;
import com.chaupal.platform.runtime.DeploymentRole;
import java.security.Principal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The player's wallet and the daily reward (FR-10). Read and claim only: there is no endpoint that
 * spends, buys, stakes or transfers currency (CR-1..CR-5).
 */
@RestController
@RequestMapping("/api/v1")
@ConditionalOnDeploymentRole(DeploymentRole.API)
class WalletController {

  private final Ledger ledger;
  private final DailyRewards daily;

  WalletController(Ledger ledger, DailyRewards daily) {
    this.ledger = ledger;
    this.daily = daily;
  }

  /** Balances and today's daily reward. */
  @GetMapping("/wallet")
  WalletView wallet(Principal principal) {
    PlayerId player = CurrentPlayer.of(principal);
    return WalletView.of(ledger.wallet(player), daily.status(player));
  }

  /** Claims today's reward (idempotent: a second claim the same day grants nothing). */
  @PostMapping("/rewards/daily")
  ClaimView claimDaily(Principal principal) {
    PlayerId player = CurrentPlayer.of(principal);
    DailyRewards.Claim claim = daily.claim(player);
    return new ClaimView(
        claim.granted(), claim.streak(), claim.coins(), ledger.wallet(player).coins());
  }

  /** Response of {@code GET /api/v1/wallet}. */
  record WalletView(
      long coins, long xp, boolean dailyClaimed, int dailyStreak, int dailyCoins, int nextStreak) {
    static WalletView of(Wallet wallet, DailyRewards.Status status) {
      return new WalletView(
          wallet.coins(),
          wallet.xp(),
          status.claimedToday(),
          status.streak(),
          status.coinsToday(),
          status.nextStreak());
    }
  }

  /** Response of {@code POST /api/v1/rewards/daily}. */
  record ClaimView(boolean granted, int streak, int coins, long balance) {}
}
