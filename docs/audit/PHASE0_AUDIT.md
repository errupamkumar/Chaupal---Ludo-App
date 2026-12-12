# Phase 0 — Discovery & Audit

Date: 2026-12-12 · Auditor: Claude (lead engineer) · Scope: whole repository at commit `9b16494` plus the uncommitted work in the tree.
No code was changed in this phase. Every result below comes from a command that was run on this machine; the command is named next to the result.

---

## 1. What the project is

**Chaupal** is a free Android game hub for Hindi-belt players. Ludo is the main game; Snakes & Ladders is also playable. The BRD ([docs/BRD.md](../BRD.md)) describes a much larger product (Chaupar, Bagh-Bakri, Carrom, Call Break, voice chat, shop, village building). This audit measures the project against **the goal you set now: a production-ready Ludo game on Google Play**.

### Tech stack (with versions)

| Part | Technology | Versions |
|---|---|---|
| Mobile app | React Native, bare (not Expo), TypeScript strict, New Architecture, Hermes | RN 0.87.1, React 19.2.3, TypeScript 6.0.3 |
| Mobile libraries | Redux Toolkit (state), React Navigation (native-stack), Skia (board drawing), Reanimated + Worklets (animation), MMKV (storage), i18next, @noble/hashes (RNG) | RTK 2.13.0, Nav 7.5.0 / 7.20.0, Skia 2.13.1, Reanimated 4.7.0, Worklets 0.13.0, MMKV 4.3.2, i18next 26.4.2 |
| Android build | Gradle wrapper 9.4.1, AGP from the RN Gradle plugin, Kotlin 2.2, NDK 27.1.12297006, build-tools 37.0.0 | minSdk 26 (Android 8.0), compileSdk 37, **targetSdk 36** |
| Own native code | Kotlin module `ChaupalNativeModule` (sounds via SoundPool/MediaPlayer, app constants, crash files) and `CrashCapture` | `mobile/android/app/src/main/java/com/com.chaupal.app/` |
| Backend | Java 21, Spring Boot 4.1.1 + Spring Modulith 2.1.1, modular monolith, 3 deployables (`api-app` :8080, `realtime-app` :8085 WebSocket, `worker-app`) | `backend/gradle/libs.versions.toml` |
| Data | PostgreSQL 16 (Flyway migrations), Redis 7 (live match snapshots) | `compose.yaml` |
| Shared rules | JSON rules spec + fixtures run by **both** the Java and TypeScript engines | `rules-spec/` |
| Quality tooling | Jest + fast-check, ESLint, Prettier; JUnit 5, jqwik, Testcontainers, ArchUnit, Spotless, Checkstyle, SpotBugs, Error Prone + NullAway, JaCoCo, PIT | |
| Ops (written, not deployed) | Docker, Prometheus, Grafana, Tempo, OTel collector, GitHub Actions (4 workflows) | `infra/`, `.github/workflows/` |

### Folder map

```
backend/            Java backend: apps/ (3 deployables), modules/ (identity, match, rules, rules-ludo,
                    rules-snakes, economy, leaderboard, telemetry, platform), verification/ (ArchUnit)
mobile/             React Native app
  src/app/          store, persistence, navigation, App root
  src/core/         audio, crash, design system, i18n (en/hi/bho), native bridge, network, storage
  src/features/     home, onboarding, setup, settings, profile, online, leaderboard, wallet
  src/games/        core (RNG, seeds, players), ludo (engine, ai, board, match, screens), snakes
  android/          Gradle project, Kotlin sources, sounds (res/raw), fonts
rules-spec/         Normative rules (RULES.md), JSON fixtures, game traces, RNG spec + test vectors
docs/               BRD, build prompt, architecture, ADR-0001…0008, traceability, runbook, API specs
infra/, load-tests/ Docker/observability config; load-tests folder is empty
tools/              friend-bot.mjs (a scripted online opponent), generate-sounds.py
```

### How to run (as documented in README, verified parts marked)

| Step | Command | Verified today |
|---|---|---|
| Mobile checks | `cd mobile && npm run typecheck && npm run lint && npm test` | ✅ |
| Android build | `cd mobile/android && ./gradlew assembleRelease bundleRelease` | see §2 |
| Backend build + tests | `docker compose up -d postgres redis` then `cd backend && ./gradlew build` (needs Docker running) | see §2 |
| Run on emulator | `npx react-native run-android` with Metro, or install the release APK | see §2 |

---

## 2. Build and run results

| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | ✅ exit 0, no errors |
| ESLint | `npx eslint . --max-warnings 0` | ✅ exit 0, no warnings |
| Prettier | `npx prettier --check "src/**/*.{ts,tsx,json}" "*.{js,json}"` | ❌ 2 files not formatted: `jest.config.js`, `tsconfig.json` |
| Jest (mobile) | `npx jest --coverage` | ✅ **37 suites, 346 tests passed, 0 failed** (108 s). Coverage of `.ts` files: 92.31 % statements, 87.51 % branches, 91.52 % functions, 92.61 % lines. Warning: "A worker process has failed to exit gracefully … tests leaking due to improper teardown" |
| npm audit | `npm audit --omit=dev` | ⚠️ 8 vulnerabilities (1 critical, 4 high, 3 moderate): cross-spawn, ws, body-parser, joi, launch-editor, fast-xml-parser, qs, terser. All come in through React Native's **build/dev tooling** (Metro, CLI, dev middleware); none is bundled into the app's JavaScript. Still must be fixed or overridden before CI's `--audit-level=high` gate can pass |
| Android release build | `./gradlew assembleRelease bundleRelease` | ✅ BUILD SUCCESSFUL in 51 min (native C++ for 4 CPU types on a busy machine). 0 errors; only deprecation warnings (§2.1) |
| Backend build + tests | `./gradlew build`, then `./gradlew test --rerun` to force every test to run again | ✅ BUILD SUCCESSFUL both times. **324 tests, 0 failures, 0 errors, 0 skipped** across 13 modules (Testcontainers Postgres + Redis) |
| App on emulator | release APK on the `chaupal_lowend_api26` emulator (Android 8.0, 2 GB RAM) | ✅ Starts and plays; 3 problems seen (§2.3) |

Environment found: Node 22.12.0, npm 11.13.0, JDK 21.0.8, Android SDK at `D:\AndroidSdk` (platforms 36 and 37, NDK 27.0/27.1, emulator, an API 26 x86_64 image and an AVD `chaupal_lowend_api26`), Docker Desktop 29.5.3 (was stopped; I started it for the backend tests). The machine has 16 GB RAM with about 2 GB free, so native Android builds are slow.

### 2.1 Android release build

| Item | Result | How checked |
|---|---|---|
| Outputs | `app-release.apk` **133.8 MB** (universal, all 4 CPU types), `app-release.aab` **86.3 MB** | `ls -la` |
| What makes it big | Skia is ~14.5 MB per CPU type, React Native ~7 MB, Hermes ~2.5 MB; native libraries are stored uncompressed (needed for 16 KB pages). arm64 libraries alone total 33 MB uncompressed | `unzip -lv` |
| Per-phone download size | **Not measured yet** (needs `bundletool get-size`); Play sends only one CPU type per phone and compresses it, so the real download is far below 86 MB, but the 30 MB budget is unproven (P1-8) | — |
| Package / versions | `com.chaupal.app`, versionCode 1, versionName 1.0, compileSdk 37, **targetSdk 36**, minSdk 26 | `aapt2 dump badging` |
| Permissions | `INTERNET`, `VIBRATE` and the AndroidX-generated `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` only | `aapt2 dump badging` |
| Exported components | `MainActivity` (launcher, must be exported) and AndroidX `ProfileInstallReceiver` (guarded by the system `DUMP` permission — standard). `InitializationProvider` not exported | merged release manifest |
| Hardening | `allowBackup=false`, `usesCleartextTraffic=false`, R8 minify + resource shrink on, not debuggable (no `debuggable` flag in release) | merged manifest, `build.gradle` |
| 16 KB page size | ✅ Zip alignment OK (`zipalign -c -P 16 -v 4` → "Verification successful") and **all 19 arm64 `.so` files have 16 KB (0x4000) LOAD alignment** | `llvm-readelf -lW` on each library |
| Signing | ❌ Signed with **`CN=Android Debug`** (SHA-256 `fac61745…3b9c`) because no release key is configured — Play will reject it (B4) | `apksigner verify --print-certs` |
| Warnings in our own files | `MainActivity.kt:21` uses a deprecated `DefaultReactActivityDelegate` constructor; `app/build.gradle` uses Groovy `prop value` syntax that Gradle 10 will remove (`namespace`, `signingConfig`, `shrinkResources`, `ndkVersion`, `buildConfig`); `gradle.properties` flags `android.newDsl=false` and `android.builtInKotlin=false` are deprecated (needed until React Native supports AGP 9 DSL). The other ~60 deprecation lines come from libraries | build log |

### 2.2 Backend build

`./gradlew build` → BUILD SUCCESSFUL in 2 min 56 s (compile, Spotless, Checkstyle, SpotBugs, Error Prone/NullAway, JaCoCo and PIT gates, tests). Because Gradle reused earlier results, I forced a second run with `./gradlew test --rerun`: all 13 test tasks executed, BUILD SUCCESSFUL in 3 min 29 s. JUnit reports: 324 tests (rules-ludo 108, rules-snakes 77, match 55, rules 19, economy 14, platform 13, identity 11, architecture 7, telemetry 6, leaderboard 5, 3 smoke tests × 3 apps), 0 failed. Only warnings: Gradle 10 deprecations and a JVM class-sharing notice.

### 2.3 Running the app

Release APK installed on the `chaupal_lowend_api26` emulator (Android 8.0, 2 GB RAM, 1080×1920). Screenshots in [phase0-screens/](phase0-screens/).

| Check | Result |
|---|---|
| Cold start | `am start -W` TotalTime **3,536 ms** on first launch, 1,877 ms on a relaunch (budget ≤ 5 s; emulator numbers, a real low-end phone will differ) |
| First launch | Language picker in Hindi, English, Bhojpuri ✅ |
| Home → vs Computer → Classic 4 players → Start | Board, dice, computer turns, token entry all work ✅. No JavaScript errors in logcat |
| Kill the app mid-match, reopen | "Continue your game" appears and the match resumes exactly ✅ |
| Rotate to landscape | ❌ **Board shrinks to a thumbnail and the dice disappears off-screen — the game cannot be played** (B6, screenshot 04) |
| Android Back during a match | ❌ Leaves to Home immediately, no confirmation; the match is saved and can be continued (B5, screenshot 05) |
| Coin counter on Home | ❌ The 🪙 coin emoji shows as an empty box on Android 8 (emoji too new for the phone's font) and the value is "–" because there is no server (B12, screenshot 02) |
| App sent to background for 20 s while computers play | ✅ Computers made at most 2 moves, so React Native pauses the timers as expected — B7 **not reproduced** |

---

## 3. Feature completeness

Status key: **Done** = implemented and covered by tests or seen working · **Partial** = works with gaps · **Missing** = not built · **Broken** = built but does not work in a release build.

### 3.1 Core rules (Ludo engine — `mobile/src/games/ludo/engine/ludo.ts`, Java twin `backend/modules/rules-ludo/.../LudoRules.java`, spec `rules-spec/ludo/RULES.md`)

| Feature | Status | Evidence | Notes |
|---|---|---|---|
| Dice roll, fair randomness | **Done** (offline: see note) | `games/core/rng.ts` `uniform()`/`rollDie()`: HMAC-SHA256 counter-mode with rejection sampling (no modulo bias). Server seeds from `SecureRandom` (`Rng.newSeed()`). Test vectors shared by Java, TS and an independent Node script (`rules-spec/rng/vectors.json`) | Offline seeds come from `globalThis.crypto.getRandomValues` **if present**, otherwise a SHA-256 hash of `Date.now()` + `Math.random()` (`games/core/seed.ts`). React Native 0.87 ships no `crypto.getRandomValues` polyfill (none found in `node_modules/react-native/Libraries`), so on a phone offline games almost certainly use the fallback — statistically fine, not cryptographic. **No chi-square / distribution test exists.** |
| Token leaves yard only on a 6 | **Done** | `canMove()`; config `entryRolls: [6]`; fixtures `ludo-001`, `ludo-014` | Configurable (e.g. 1 or 6) |
| Extra turn on a 6 | **Done** | `applyMove()` extra-turn rule; `ludo-002`, `ludo-018` | Also extra turn on capture and on reaching home (`ludo-004`, `ludo-009`) |
| Three 6s rule | **Done** | `applyRoll()`; `ludo-003`, `ludo-019`, `ludo-020` | **Variant implemented:** the **third** consecutive six in one turn is **forfeited** — no move with it and the turn passes. Moves already made with the first two sixes **stay** (they are not undone). |
| Capture → back to yard | **Done** | `captureAt()`; `ludo-004`, `ludo-006`, `ludo-007`, `ludo-015` | Landing on an unsafe square sends **every** opponent token on it home (also two tokens of the same opponent). Capture grants an extra roll |
| Safe / star squares | **Done** | `safeSquares: [0,8,13,21,26,34,39,47]` (4 start + 4 star squares); `ludo-005` | Opponents may share a safe square |
| Blocks (pair of own tokens) | **Missing** | `RULES.md` §10 "Not in version 1" | Today a pair can be captured together and anyone can pass it. **Rule decision needed (question 1).** |
| Exact roll to reach home | **Done** | `canMove()` `position + dice <= HOME`; `ludo-008`, `ludo-024` | |
| Win detection | **Done** | `isGameOver()`; `ludo-010`, `ludo-012`, `ludo-029`, `ludo-030` | Classic = play until one player is left; Quick = first finisher wins; Team Up = first pair to finish both |
| Ranking 1st–4th | **Done** | `rankingOf()`; `ludo-013`, `ludo-031` | Finishers in order, then the rest by progress, then seat |
| Engine is pure and separate from UI | **Done** | Engine files import nothing from React; same fixtures pass in Java and TS | Already meets the Phase 1 requirement |
| No valid move | **Done** | `applyRoll()` → `noMove` event, turn passes; `ludo-025` | |

### 3.2 Modes

| Feature | Status | Evidence | Notes |
|---|---|---|---|
| 2 / 3 / 4 players | **Done** | `SEATS_BY_PLAYER_COUNT`, `GameSetupScreen` | 2 players sit opposite (red vs yellow) |
| Variants: Classic (4 tokens), Quick (2 tokens), Team Up (2 v 2) | **Done** | `match/presets.ts`, `rules-spec/ludo/presets.json` | |
| vs computer, 3 levels | **Done** | `ai/ludoBot.ts` easy/medium/hard; tests: always legal, beats random > 80 %, medium/hard beat easy > 85 %, hard ≥ medium | Bots are deterministic per state (resume-safe) |
| Local pass-and-play | **Done** | `mode: 'local'`, names per seat in setup | No hand-over screen between players (fine for a shared board) |
| Online multiplayer | **Partial → Broken in a release build** | Backend `MatchService`, `LiveMatch`, `MatchWebSocketHandler`; app `onlineService.ts`, `matchSocket.ts`; tests `OnlineMatchIntegrationTest`, `onlineService.test.ts` | Works against a server on your PC (emulator + friend-bot, per PROGRESS). **No production server exists**: the release build points at `https://api.chaupal.example` (placeholder, `core/network/endpoints.ts:21`). Quick Match with disclosed bot fill exists in the backend (committed) and in the app (**uncommitted**) |
| Private room / invite code | **Partial** | 6-digit code, share sheet (`OnlineLobbyScreen`), wrong-code rate limit | Same server problem. No deep link into a room (share sends text only) |

### 3.3 Game flow

| Feature | Status | Evidence | Notes |
|---|---|---|---|
| Turn timer | **Partial** | Server: 30 s per turn, 10 s while disconnected (`MatchSettings`) | **No countdown shown in the app.** Offline has no timer (none needed vs computer) |
| Auto-move / skip on timeout | **Partial** | Server plays the turn with `rules.botMove()` on timeout (`LiveMatch.turnExpired`); app auto-plays when only one token can move (offline and online) | Online only; works server-side |
| Pause / resume | **Partial** | Offline match saved on every change (`store.ts` → MMKV); Home shows **Resume** (`HomeScreen.tsx:186`); emulator: killed app resumed the exact match | No pause menu. No explicit `AppState` handling, but on the emulator React Native paused the computer's timers in the background |
| Quit / leave | **Partial** | 🏠 button on the table (`LudoTable.tsx`) | **No confirmation.** Android hardware **Back** is not handled (`BackHandler` unused): on the emulator it went straight to Home mid-match |
| Reconnect after network loss | **Done (online)** | `matchSocket.ts` backoff with jitter + `match.resume` by seq; server keeps the seat and lets the computer play meanwhile; unit + integration tests | Not yet tried on a real flaky mobile network |
| Restore after the app is killed | **Offline Done · Online Missing** | `persistence.ts` validates and restores offline Ludo/Snakes | Online match id is not persisted and the server has no "my running match" call, so after a kill the player cannot get back into an online match |
| Rotation | **Broken** | No `screenOrientation` in `AndroidManifest.xml` | Emulator: in landscape the board is a thumbnail and the dice is off-screen |
| App backgrounded mid-turn | **Done (seen)** | Music pauses (`ChaupalNativeModule.onHostPause`); timers paused on the emulator | Re-test on real phones in UAT |

### 3.4 UI / UX

| Feature | Status | Evidence | Notes |
|---|---|---|---|
| Home screen | **Done** | `HomeScreen.tsx` (6 mode tiles, resume, profile, coins, leaderboard); seen on emulator | Coins / daily reward / leaderboard need the server (show "–"); coin emoji is an empty box on Android 8 |
| Language picker on first launch | **Done** | `LanguagePickerScreen.tsx` | |
| Settings | **Done** | `SettingsScreen.tsx`: language, sound, music, vibration, board theme, server address, test connection | "Server address" is a developer feature — should be hidden in the store build |
| Sound / music toggles | **Done** | `settingsSlice.ts`, `useAudio.ts`, 13 OGG sounds + 1 music loop | |
| Vibration | **Done** | `Vibration` API, `match/feedback.ts`, toggle | |
| Animations | **Done** | Reanimated hop-by-hop tokens, tumbling dice, notices, confetti (respects reduced-motion) | 60 fps not measured yet |
| Tutorial / how to play | **Missing** | none | |
| Responsive layout | **Partial** | Board sized from the free area (`LudoTable` `onLayout`), `useWindowDimensions` in places | Only the API 26 phone emulator was ever used. Small phones, tablets and landscape not tested |
| Dark mode | **Missing** | 3 board looks (classic / royal / festive), no system dark theme | |
| Accessibility | **Partial** | 48 dp minimum touch (`sizes.minTouch`, tokens use `max(48, cell)`), `accessibilityLabel` on 30 controls, token labels like "Red token 1" | Overlapping 48 dp token hit areas on small boards; contrast not audited |
| App icon / splash | **Missing** | `res/mipmap-*/ic_launcher.png` is the **default green Android robot**; no adaptive icon (`mipmap-anydpi-v26`), no splash | Store blocker |

### 3.5 Extras

| Feature | Status | Evidence | Notes |
|---|---|---|---|
| Profile / avatar | **Done** | `profileSlice.ts`, `ProfileScreen.tsx` (name, emoji avatar, XP level) | Local to the phone |
| Stats / history | **Partial** | played/won per game, XP (`profileSlice`) | No match history list |
| Leaderboard | **Partial** | Backend `WeeklyBoard`; app `LeaderboardScreen.tsx` (**uncommitted**) | Needs the server |
| Coins + daily reward | **Partial** | Backend ledger (earned only, no transfer, compliance tests); app `useWallet.ts`, `DailyRewardSheet.tsx` (**uncommitted**) | Needs the server. Coins cannot be bought, staked or cashed out — no real-money element |
| Emoji reactions online | **Partial** | `Reactions.tsx` (**uncommitted**), server rate limit | Needs the server |
| Ads | **Missing** | none | BRD plans rewarded ads later |
| In-app purchases | **Missing** | none | |
| Notifications | **Missing** | none | |
| Localisation Hindi + English | **Done** | `core/i18n/locales/en.json`, `hi.json`, `bho.json` (Bhojpuri) — 220 keys each, no missing keys (checked by script) | Hindi/Bhojpuri not yet reviewed by native speakers |
| Crash reporting | **Partial** | JS errors + native crashes saved to files and uploaded to the **own** server (`crashReports.ts`, `CrashCapture.kt`) | Without a server, reports are never sent. No Crashlytics |
| Snakes & Ladders (bonus game) | **Done** | `games/snakes/*`, 18 fixtures + traces in both engines, 3 boards | |

---

## 4. Bugs, risks, dead code, secrets, TODOs

### 4.1 Release blockers and real bugs

| # | Finding | Where | Impact |
|---|---|---|---|
| B1 | Release build talks to a placeholder server `https://api.chaupal.example` / `wss://rt.chaupal.example` | `core/network/endpoints.ts:21-24` | Online play, Quick Match, coins, daily reward, leaderboard and crash upload **do not work** in a store build |
| B2 | ~2,850 lines of work are **uncommitted** (20 modified + 13 new files, dated 2026-10-11): Quick Match screen, reactions, wallet, leaderboard, crash handling, HTTP timeouts, release signing config | `git status` | One bad checkout loses them. Tests pass with them in place |
| B3 | Default Android robot icon, no adaptive icon | `res/mipmap-*` | Play listing blocker |
| B4 | No release upload key yet; the release build silently signs with the **debug key** (confirmed: today's APK is signed `CN=Android Debug`) | `app/build.gradle` `signingConfig … ? release : debug` | A debug-signed AAB is rejected by Play. Better to fail the build loudly |
| B5 | Android Back button mid-match leaves without confirmation (confirmed on emulator) | no `BackHandler` / `beforeRemove` | Offline: match is saved, "Continue" works, so annoying but not data loss. Online: the seat is left to the computer |
| B6 | Orientation not locked; **landscape is unplayable** (confirmed: board becomes a thumbnail, dice off-screen) | `AndroidManifest.xml`, `LudoTable.tsx` | Any player with auto-rotate on can hit this |
| B7 | ~~Computer turns keep playing in the background~~ — **not reproduced** on the emulator (timers pause) | `LudoGameScreen.tsx` | Keep as a Phase 2 / UAT test case; no fix planned |
| B12 | 🪙 coin emoji renders as an empty box on Android 8 (confirmed) | `HomeScreen.tsx` coin pill, `DailyRewardSheet.tsx` | Any emoji newer than the phone's font breaks; an icon image is safer. Matters only if coins ship |
| B8 | Online match cannot be rejoined after the app is killed | online state not persisted; no server lookup | Player loses the match to the computer |
| B9 | Developer "server address" setting and plain-HTTP option ship to users | `SettingsScreen`, `normaliseServerUrl` adds `http://` | Confusing; cleartext is still blocked by the manifest in store builds, so the setting just fails |
| B11 | Every launch and every visit to Home contacts the server: a guest account is created and the profile name/avatar is uploaded (`App.tsx` `online.saveProfile`), and the wallet is fetched (`HomeScreen` `useWallet().refresh`) — even for people who only play offline | `app/App.tsx:93-97`, `features/home/HomeScreen.tsx:49-53` | Privacy/Data Safety: personal data (name) leaves the phone without the player choosing online play. Should happen only when the player opens an online feature |
| B10 | The 🔊 "listen" button on the first-launch language picker does nothing (it calls a silent stub) | `LanguagePickerScreen.tsx:67`, `core/voice/voicePrompter.ts` | A visible control that does nothing on the very first screen. Either record voice samples or remove the button |

### 4.2 Risky code / technical debt

| # | Finding | Where |
|---|---|---|
| R1 | Offline dice seed may fall back to `Math.random()` + time (hashed) | `games/core/seed.ts` |
| R2 | Refresh token stored unencrypted in MMKV (known follow-up F-08) | `core/network/authClient.ts` |
| R3 | Backend supports **one** realtime server only (match state lives in that process, Redis is a snapshot for restart) — ADR-0008, F-12 | `backend/modules/match` |
| R4 | Match snapshot rewritten on every move (O(moves)) — F-11 | `MatchRedisStore.java` |
| R5 | `persistence.ts` restores saved matches after checking config, seed and seat counts, but not every token position range; a corrupted save could crash the game screen (the error boundary would catch it) | `app/persistence.ts:54-85` |
| R6 | Jest reports a leaking worker (open handle/timer in some test) | jest output |
| R7 | CI has never run (no git remote). It would fail today: Prettier (2 files), missing `npm run size:check` script referenced in `mobile.yml`, and `npm audit --audit-level=high` | `.github/workflows/mobile.yml` |
| R8 | Kotlin sources sit in a folder literally named `com/com.chaupal.app/` | `android/app/src/main/java/` — works, but unusual |
| R9 | Release key instructions referenced from `build.gradle` ("see RUNBOOK") do not exist in RUNBOOK | `docs/RUNBOOK.md` |
| R10 | Today's universal release APK is **133.8 MB** and the AAB 86.3 MB (all 4 CPU types; October's APK was 74.7 MB). The per-phone download still needs measuring against the 30 MB budget; dropping the x86/x86_64 emulator CPU types from store builds is an easy win | `app/build/outputs/` |

### 4.3 Dead code / clutter

- `CHAUPAL_BUILD_PROMPT.md` (untracked) is a byte-for-byte duplicate of `docs/BUILD_PROMPT.md`.
- `backend/modules/*/.jqwik-database` (3 files) are test-run caches committed to git.
- `mobile/src/games/ludo/match/presets.ts`: `QUICK_VS_COMPUTER`, `CLASSIC_VS_COMPUTER` look unused by the app (used by tests only) — to confirm in Phase 4.
- `core/voice/voicePrompter.ts` is a silent stub with 0 % coverage (voice prompts not built) — see B10.
- `load-tests/` is empty.
- `docs/PROGRESS.md` and `docs/TRACEABILITY.md` are out of date (e.g. Snakes & Ladders FR-05 still "Planned").

### 4.4 Secrets

- **No secrets found** in tracked files or git history (scanned all commits for keys, passwords, tokens and private keys; 0 private keys).
- `.env` (local DB password, JWT secret) exists on disk but is git-ignored and was never committed.
- `mobile/android/app/debug.keystore` is committed — this is the public React Native debug key, which is normal and harmless.
- Local default DB password `chaupal-local` appears in `application-local.yml` (dev only).

### 4.5 TODO / FIXME

None. `grep -rn "TODO|FIXME|XXX|HACK"` over mobile, backend and Android sources returns nothing. Open work is tracked as follow-ups F-01…F-12 in `docs/PROGRESS.md`.

### 4.6 Brand / IP

Commit `5a4ee9f` calls the table "Ludo King-style". The app name and code use the original brand **Chaupal**, and no "Ludo King" text appears in the app. On the emulator the board is the traditional public-domain Ludo cross (four coloured yards, star squares) drawn in code, with emoji avatars and the OFL-licensed Poppins font — nothing copied from another game was seen. The new app icon and store screenshots must stay original too, and the store listing must not name other games.

---

## 5. Completion estimate

**≈ 60 % of the way to a Play-ready Ludo release.**

| Area | Weight | Done | Why |
|---|---|---|---|
| Game rules engine | 25 % | 95 % | Pure, deterministic, identical in Java and TS, 32 fixtures + 21 traces + property tests, 108 Java Ludo tests. Only blocks missing (needs your rule choice) |
| Offline game experience | 25 % | 80 % | All modes and levels work and resume (seen on emulator); landscape broken, Back not handled, no how-to-play, emoji glyph gap on Android 8 |
| Online | 15 % | 55 % | Server-authoritative backend is well built (324 backend tests green), but there is no hosted server and part of the app side is uncommitted |
| Tests | 10 % | 60 % | 346 mobile + 324 backend tests; no UI screen tests, no E2E, no dice chi-square, no 1,000-game simulation |
| Security / release config | 10 % | 55 % | R8, no cleartext, no backup, 2 permissions, 16 KB pages already OK; no upload key (debug-signed today), vulnerable dev deps |
| Store readiness | 15 % | 5 % | Default robot icon; no screenshots, listing, privacy policy, Data Safety, rating |

Weighted total ≈ 0.25·95 + 0.25·80 + 0.15·55 + 0.10·60 + 0.10·55 + 0.15·5 ≈ **64 %**, rounded down to 60 % because nothing has been tried on a real phone yet.

---

## 6. Prioritised plan

Item IDs are stable so later phases can refer to them.

### P0 — blocks release

| ID | Item | Fixes |
|---|---|---|
| P0-1 | Review and commit the uncommitted October work in small commits (tests stay green) | B2 |
| P0-2 | Apply the release-scope decision (question 4). Offline 1.0: a build flag hides online, coins, daily reward, leaderboard and the server setting, and the app makes **no network calls** until the player opens an online feature. Online 1.0: hosted backend with TLS and a real domain | B1, B9, B11, B12 |
| P0-3 | Original adaptive app icon + splash screen | B3 |
| P0-4 | Release signing: upload keystore outside the repo, Play App Signing; a release build **fails** without the key instead of using the debug key | B4 |
| P0-5 | Lock to portrait | B6 |
| P0-6 | Implement the rule answers to questions 1–3 in **both** engines with fixtures | — |
| P0-7 | Verify release hardening on the final AAB (debuggable, cleartext, R8, exported components, permissions, 16 KB pages — all OK today — plus the current Play target-API rule) | — |
| P0-8 | Privacy policy + Data Safety answers matching the real data flows (Phase 6); account deletion if online ships | — |

### P1 — should have

| ID | Item | Fixes |
|---|---|---|
| P1-1 | How-to-play screen (English, Hindi, Bhojpuri) | — |
| P1-2 | Back button / leave confirmation during matches | B5 |
| P1-3 | Offline dice seed from Android `SecureRandom` through the existing native module (no new dependency) | R1 |
| P1-4 | Tests (Phase 2): dice chi-square, thousands of AI-vs-AI games, screen tests, E2E flows, Java↔TS differential ≥ 1,000 games, background/kill/rotate cases | — |
| P1-5 | Responsive check on small phone / large phone / tablet emulators; fix what breaks | — |
| P1-6 | Fix CI: Prettier, missing `size:check` script, audit gate; update or override vulnerable dev deps | R7 |
| P1-7 | Crash reporting that works without our server (Play Console vitals is free and automatic; Crashlytics only with your OK) | — |
| P1-8 | Size and speed: store builds with ARM CPU types only, measure per-phone download with bundletool, cold start and frame rate on the 2 GB emulator | R10 |
| P1-9 | Remove the silent "listen" button on the language picker (recorded voice samples are P2) | B10 |
| P1-10 | Clean-up: duplicate build prompt, committed jqwik caches, stale PROGRESS/TRACEABILITY, Jest open handle, Gradle 10 deprecations in `app/build.gradle`, deprecated `MainActivity` delegate | R6, §4.3 |
| P1-11 | Online only: visible turn countdown, rejoin after the app is killed, encrypted refresh token, Back confirmation that keeps the seat | B8, R2 |

### P2 — nice to have (only with your approval)

Dark mode · match history · push notifications · WhatsApp deep link into a room · rewarded ads · in-app purchases · friends list · voice chat · recorded voice prompts · Chaupar and Bagh-Bakri · more languages.
