/**
 * Economy (FR-10; compliance rules CR-1 to CR-5): an append-only double-entry ledger with
 * idempotent grants, coins and XP minted by the game for finished online matches and daily rewards,
 * and the player's wallet. By design there is no operation that moves value between two players, no
 * stake and no paid entry; the public API is {@link com.chaupal.economy.Currency} and {@link
 * com.chaupal.economy.Wallet}.
 */
@ApplicationModule(displayName = "Economy")
@NullMarked
package com.chaupal.economy;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
