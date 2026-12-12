# Traceability Matrix

> **Partly stale (2026-12-12).** The requirement → test mapping below was last updated on 2026-10-01. Release 1.0 is offline-only: online items (FR-07…FR-14) are built and tested but hidden in store builds. See [PROJECT_STATUS.md](../PROJECT_STATUS.md) for the current scope.

Every requirement in [BRD.md](BRD.md) and every compliance rule in [BUILD_PROMPT.md](BUILD_PROMPT.md) §2, mapped to the code and tests that prove it. Tests carry the ID as a tag (JUnit `@Tag("FR-07")`, Jest `describe('FR-07 …')`).

Status: **Planned** · **In progress** · **Done** (tests green) · **Deferred** (with reason)

## Functional requirements

| ID | Requirement (short) | Milestone | Modules | Code | Tests | Status |
|---|---|---|---|---|---|---|
| FR-01 | One-tap sign-in (Google, OTP auto-read, Truecaller); guest play | M1 (guest), M2 (Google, OTP, Truecaller) | identity; mobile `core/network` | `AuthService`, `AuthController`, `IdentityRepository`; `authClient.ts` | `GuestAuthIntegrationTest`, `JwtPropertiesTest`; `authClient.test.ts` | In progress (guest done) |
| FR-02 | Language picker with voice sample; switch any time | M1 | mobile `core/i18n`, `features/onboarding` | `languages.ts`, `i18n.ts`, `LanguagePickerScreen`, `settingsSlice` | `i18n.test.ts` (all keys in all languages), `store.test.ts` | In progress (voice sample stubbed) |
| FR-03 | Ludo with desi house rules | M1 | rules, rules-ludo; mobile `games/ludo` | `rules-spec/ludo/*`; `LudoRules`, `LudoConfig`; `ludo.ts`, `config.ts` | `LudoConformanceTest`, `LudoTracesConformanceTest`, `LudoPropertiesTest`, `LudoConfigTest`; `ludo.conformance.test.ts`, `ludo.traces.conformance.test.ts`, `ludo.property.test.ts`, `config.test.ts` | Done |
| FR-04 | Chaupar (cowries) and Bagh-Bakri | M2 | rules (chaupar, baghbakri); mobile `games/*` | | | Planned |
| FR-05 | Snakes & Ladders (family/kids) | M2 | rules (snakesladders); mobile `games/snakesladders` | | | Planned |
| FR-06 | Offline vs computer (3 levels) and pass-and-play | M1 (Ludo, 1 level), M2 (all) | mobile `games/ludo/ai`, `games/ludo/match` | `ludoBot.ts`, `ludoMatchSlice.ts`, `LudoGameScreen`, `LudoResultScreen` | `ludoBot.test.ts`, `ludoMatchSlice.test.ts`, `status.test.ts`, `presets.test.ts`, `feedback.test.ts`, `geometry.test.ts`, `confettiLayout.test.ts` | In progress (1 level, no pass-and-play yet) |
| FR-07 | Online 2–4 matchmaking and private rooms by 6-digit code | M1 (private room), M2 (matchmaking) | match; realtime-app; mobile `features/online` | `MatchService`, `LiveMatch`, `MatchWebSocketHandler`, `MatchRedisStore`; `onlineService.ts`, `OnlineLobbyScreen` | `OnlineMatchIntegrationTest`, `LiveMatchTest`, `MatchRedisStoreTest`; `onlineSlice.test.ts`, `onlineService.test.ts`, `CodeBoxes.test.ts` | In progress (private rooms done; code tiles + share sheet) |
| FR-08 | Reconnect within 60 s; bot plays meanwhile | M1 (resume by seq), M2 (bot turn) | match; mobile `core/network` | `match.resume` handling; `matchSocket.ts` | `OnlineMatchIntegrationTest` (resume), `matchSocket.test.ts` | In progress (resume done, bot takeover F-06) |
| FR-09 | Rewarded ads; interstitials ≤ 1 per 3 matches | M2 | ads, economy; mobile `core/sdk/ads` | | | Planned |
| FR-10 | Daily login reward; free daily league tickets | M2 | economy, liveops | | | Planned |
| FR-11 | Voice chat in private rooms and with friends; mute/report | M3 | moderation; mobile `core/sdk/voice` | | | Planned |
| FR-12 | Quick-chat emotes and voice lines per language | M3 | match; mobile `features/match` | | | Planned |
| FR-13 | Friends; WhatsApp invite deep links into rooms | M3 | social | | | Planned |
| FR-14 | Village/pincode/district weekly leaderboards | M3 | leaderboard | | | Planned |
| FR-15 | Carrom (physics) and Call Break | M3 | rules (carrom, callbreak); mobile `games/*` | | | Planned |
| FR-16 | Shop: gem packs, VIP, cosmetics, remove-ads | M3 | shop, economy | | | Planned |
| FR-17 | Mera Gaon: 12 plots × 5 levels | M4 | village | | | Planned |
| FR-18 | Festival events and season pass (free + paid tracks) | M4 | liveops, shop | | | Planned |
| FR-19 | Cosmetic gifts between friends (not convertible, not re-tradeable) | M4 | shop, social | | | Planned |
| FR-20 | Sponsored items and events | M4 | liveops, village | | | Planned |
| FR-21 | Arcade mini-games as new plugins | M5 | rules (new game modules); mobile `games/*` | | | Planned |
| FR-22 | Under-18 mode: no stranger voice, spend cap, playtime reminders | M3 | compliance, moderation, shop | | | Planned |
| FR-23 | Remote config, A/B tests, live-ops calendar | M3 (M1: minimal config endpoint) | liveops | | | Planned |

## Non-functional requirements

| ID | Requirement | Verified by | Milestone | Status |
|---|---|---|---|---|
| NFR-Size | Base download ≤ 30 MB; later content on demand | CI AAB size check per ABI | M1 onward | Planned |
| NFR-Devices | Android 8.0+ (API 26), 2 GB RAM | minSdk 26; low-end emulator profile; device lab list | M1 onward | Planned |
| NFR-Performance | Cold start ≤ 5 s; ≥ 30 fps; battery ≤ 8 %/30 min | Macrobenchmark / Flashlight on low-end profile | M1 onward | Planned |
| NFR-Network | Playable on unstable 3G; ≤ 1 MB per online Ludo match | Delta protocol; bandwidth test with network shaping | M1–M2 | Planned |
| NFR-Offline | Offline modes fully offline; progress syncs later | Offline match needs no network; state persisted in MMKV (`store.test.ts`); verified on emulator. Sync queue in M2 | M1–M2 | In progress |
| NFR-Reliability | Crash-free ≥ 99.5 %; ANR < 0.47 % | Crashlytics dashboards; probes and smoke tests (`DeployableSmokeTest`) | M0 onward | In progress |
| NFR-Backend | India region; p95 < 150 ms; 50k concurrent | Load tests (Gatling/k6) at scaled ratio | M2 onward | Planned |
| NFR-Security | Server-authoritative dice/shuffles; anti-cheat; ASVS L2 | JWT on every API/WebSocket call; refresh rotation + reuse revocation; 8 KB message cap; seq replay protection. Rate limits pending (F-04) | M1 onward | In progress |
| NFR-Privacy | DPDP: consent, minimisation, deletion, no contact upload | Consent flow tests; deletion job tests; data inventory | M2–M3 | Planned |
| NFR-Accessibility | ≥ 48 dp targets; 5-inch readable; icon + voice prompt | Component tests; lint rule on touch targets; manual checklist | M1 onward | In progress: `sizes.minTouch` 48 dp on all buttons, icon on every action, labels on tokens/dice/code, reduced-motion respected (confetti), screen-reader-visible code input. ☐ lint rule; ☐ voice prompts |

## Compliance rules (build prompt §2)

| ID | Rule | Enforced by | Milestone | Status |
|---|---|---|---|---|
| CR-1 | No paid entry, no cash or cash-equivalent prizes, no withdrawal | ArchUnit (no withdrawal/payout endpoints); compliance suite | M2 | Planned |
| CR-2 | No currency transfer, sale or trade between players; gifts cosmetic and non-re-tradeable | ArchUnit (no ledger entry with two user accounts); domain tests | M2 (economy), M4 (gifts) | Planned |
| CR-3 | Purchased gems never staked or used as entry; rewards minted by the game | Ledger reason-code whitelist; domain tests | M2 | Planned |
| CR-4 | League tickets earned only, never sold | Shop catalogue schema forbids tickets; tests | M2 | Planned |
| CR-5 | No paid random loot boxes; exact contents shown | Catalogue schema requires fixed contents; tests | M3 | Planned |
| CR-6 | Under-18: no stranger voice, daily spend cap, playtime reminders | Compliance module tests | M3 | Planned |
| CR-7 | DPDP: consent, minimisation, deletion within SLA, no contact upload | Deletion job tests; ArchUnit (no contacts permission use) | M2–M3 | Planned |
| CR-8 | Dice, shuffles and outcomes server-authoritative online | Server rolls from a hidden seed; moves checked against legalMoves + seq; `OnlineMatchIntegrationTest`, `LiveMatchTest` (seed hidden, out-of-turn, stale seq); engine property `onlyTheCurrentPlayerMayAct` | M1 | Done |
| CR-9 | Rewarded "extra dice roll" only offline vs computer (decision Q3, 2026-10-01) | Ads placement config schema + compliance test | M2 | Planned |
