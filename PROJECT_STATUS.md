# PROJECT_STATUS — Chaupal (Ludo) → Google Play release

**Read this first in every new session.** It is the single hand-over file: where the project stands, what is next, what was decided and what is still open.

| | |
|---|---|
| Last updated | 2026-12-12 (Phases 1 and 2 finished) |
| Current phase | **Phases 1 (development) and 2 (automated testing): done. Waiting for the owner to test the APK personally and approve Phase 3** |
| Next action | When approved: Phase 3 (security review, `SECURITY_REPORT.md`) |
| Owner's test APK | `mobile/android/app/build/outputs/apk/release/app-arm64-v8a-release.apk` (40 MB, most phones), `app-armeabi-v7a-release.apk` (30 MB, old 32-bit phones), `app-universal-release.apk` (134 MB, any phone). Built 2026-12-12 from the app code in commit `7d33bdd` (later commits change only tests and docs). Debug-signed test builds: install by side-loading, never upload to Play. How to install and what to try: see "Owner's personal test" below |
| Full audit | [docs/audit/PHASE0_AUDIT.md](docs/audit/PHASE0_AUDIT.md). Phase 1 screenshots: [docs/audit/phase1-screens/](docs/audit/phase1-screens/) |
| Older history | [docs/PROGRESS.md](docs/PROGRESS.md) (superseded), [docs/BRD.md](docs/BRD.md) |

## Phase tracker

| Phase | State | Owner approval |
|---|---|---|
| 0 Discovery & audit | ✅ Done 2026-12-12 | ✅ 2026-12-12 (owner delegated all choices) |
| 1 Complete development (P0 then P1) | ✅ Done 2026-12-12 (P0-7, P0-8 belong to Phases 3 and 6) | ⏳ waiting (personal test) |
| 2 Automated testing | ✅ Done 2026-12-12 (Java↔TS 1,000-game differential deferred, see below) | ⏳ waiting |
| 3 Security review (SECURITY_REPORT.md) | Not started | |
| 4 Enhancement, performance, scalability | Not started | |
| 5 UAT preparation (UAT_TEST_PLAN.md) | Not started | |
| 6 Play release package (RELEASE_CHECKLIST.md) | Not started | |

## Project in one paragraph

React Native 0.87 app (TypeScript, Hermes, New Architecture) in `mobile/`, Android only, package `com.chaupal.app`, minSdk 26, targetSdk 36, portrait. **Release 1.0 is offline-only**: Ludo (Classic 4-token, Quick 2-token, Team Up 2v2) and Snakes & Ladders, vs computer (easy/medium/hard) or pass-and-play for 2–4 players, in English, Hindi and Bhojpuri. The rules live in a pure engine (`mobile/src/games/ludo/engine/ludo.ts`) with a Java twin in `backend/`, proven identical by shared JSON fixtures in `rules-spec/`. The Java 21 / Spring Boot 4.1 backend (`backend/`) provides online rooms, quick match, coins, daily reward, leaderboard and crash reports. It is built and tested but **not deployed**. Store builds hide all of it; debug builds still show it, for development.

## Owner's personal test (end of Phase 1–2)

**Install:**
1. Copy `app-arm64-v8a-release.apk` to the phone (USB cable, or send it to yourself on WhatsApp/Drive). On an old 32-bit phone, if it says "App not installed", use `app-armeabi-v7a-release.apk`; if unsure, `app-universal-release.apk` works everywhere.
2. Tap the file. Allow "Install unknown apps" for the app you opened it from.
3. If Play Protect warns, tap "More details → Install anyway": it is a test build signed with a test key.
4. The Play Store version will be signed with a different key, so uninstall this test build before installing from Play later.

**What to try:**
- First launch: choose a language (🔊 plays a voice sample where the phone has one), then Home.
- "New here? Learn in 1 minute": picture rules; tap a card to hear it.
- vs Computer (easy, medium, hard), Pass & Play with 2–4 people, Team Up 2v2, Snakes & Ladders (3 boards).
- Press Back or 🏠 mid-game: it asks first, and the computer waits while it asks.
- Leave a game, then "Continue your game" on Home. Close the app fully, open it again, continue.
- Turn the phone: the game stays upright.
- Hindi and Bhojpuri: the Language button at the bottom of Home, or Settings (⚙️) → Language.
- Settings: sound, music and vibration switches, and board themes.

**If something is wrong:** a screenshot, what you tapped just before, and the phone model is enough.

## How to build and test (verified 2026-12-12)

```bash
# mobile checks (~7 min on this PC; the 1,000-games-per-table simulation is ~6 min of it; SIM_GAMES=50 for a quick run)
cd mobile && npx tsc --noEmit && npx eslint . --max-warnings 0 && npm run format:check && npx jest --coverage --maxWorkers=2
# owner/tester APKs (debug-signed, one per CPU type) — ~7 min with a warm Gradle cache, much longer from clean
cd mobile/android && ./gradlew assembleRelease -PchaupalTestSigning=true -PchaupalAbiSplits=true
# Play bundle: needs the upload key (docs/RUNBOOK.md "Android release signing"); CI uses -PchaupalTestSigning=true
cd mobile/android && ./gradlew bundleRelease -PchaupalVersionCode=N
cd mobile && npm run size:check          # download-size budget (30 MB) per CPU type
# on-device E2E (emulator or phone connected over adb)
cd mobile && python scripts/e2e_android.py --apk android/app/build/outputs/apk/release/app-x86_64-release.apk --out ../docs/audit/phase1-screens
# backend: start Docker Desktop first (Testcontainers), ~3 min
cd backend && ./gradlew build            # add: ./gradlew test --rerun  to force tests to run again
# emulator: AVD chaupal_lowend_api26 (Android 8.0, 2 GB)
D:/AndroidSdk/emulator/emulator.exe -avd chaupal_lowend_api26 -gpu swiftshader_indirect
```
Windows notes:
- The Android SDK must be on a path without spaces (`D:\AndroidSdk`).
- Testcontainers needs `~/.testcontainers.properties` → `docker.host=npipe:////./pipe/dockerDesktopLinuxEngine`.
- The PC has ~2 GB free RAM. **Do not run Jest while Gradle builds**: the Kotlin compile daemon then fails to start.
- `-PchaupalAbiSplits=true` cannot be combined with `bundleRelease` (AGP refuses), so build them separately.

## Evidence (Phases 1–2, all run on 2026-12-12)

**Mobile checks** (commit `86ea5af`):
- `npx tsc --noEmit`, `npx eslint . --max-warnings 0`, `npm run format:check`: all pass.
- `npx jest --coverage --maxWorkers=2`: **45 suites, 404 tests, all pass** in 357 s. Ran three times in a row for the screen tests after the fixed-seed change: 14/14 each time.
- Coverage (`src/**/*.ts`; screens are `.tsx` and tested by the screen tests instead):

| Folder | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
| All files | 94.5 % | 88.2 % | 96.5 % | 94.5 % |
| games/ludo/engine | 98.8 % | 92.9 % | 100 % | 98.7 % |
| games/ludo/ai | 99.2 % | 90.5 % | 100 % | 99.2 % |
| games/ludo/match | 99.1 % | 95.4 % | 100 % | 99.0 % |
| games/snakes/engine | 99.0 % | 97.5 % | 100 % | 99.0 % |
| games/snakes/match | 98.8 % | 94.0 % | 100 % | 98.7 % |
| games/core (dice RNG, seeds) | 98.6 % | 95.2 % | 100 % | 98.6 % |
| games/ludo/board (drawing geometry) | 100 % | 85.7 % | 100 % | 100 % |

**What the tests prove** (Phase 2 list):
- Rules edge cases, in `rules-spec/ludo/fixtures` (run by both the TS engine and the Java twin): third six forfeits (003), no capture on a safe square (005), two tokens of one colour captured together, so no blocks (006), exact roll for home (008), game end and ranking (010–013), six with no movable token (025), team rules (027–032). Plus 21 whole-game traces and property tests on random states.
- Simulation `src/games/sim/simulation.test.ts`: **1,000 games per table**, computer against computer, every move checked against the rules. Ludo: quick 2p, classic 2p/3p/4p, team 2v2 (5,000 games). Snakes: 3 boards × 2/3/4 players (9,000 games). Every game ends, no illegal move, no impossible state, captures and third-six forfeits happen, no endless game, hard beats easy more than 60 % of the time.
- Dice fairness, chi-square at p = 0.001: faces in all simulated games (df 5, critical 20.515), 600,000 rolls from one seed (df 5), consecutive pairs (df 35, critical 66.619); a die with 1 % extra sixes is caught by the same test.
- Screens (`src/test/storeBuild.screens.test.tsx`): store build shows no online, coins, leaderboard or server setting; How to play opens from Home; leave question on Back and 🏠; the computer pauses while it is open.
- Online (backend, unchanged since Phase 0, 324 tests pass): disconnect turn limit, player leaves, duplicate/stale/out-of-order moves, rate limit, resume. Not run again in Phase 2 because nothing in `backend/` changed.

**On-device E2E** (`mobile/scripts/e2e_android.py`, emulator `chaupal_lowend_api26`, Android 8.0, 2 GB, x86_64 APK): **PASS, every step**. Language first → English; Home shows only offline games; "New here? Learn" opens How to play; vs Computer → Quick → start → roll; phone turned → stays portrait; Back → "Leave this game?" → Keep playing; Back → Leave → Home shows "Continue your game"; force-stop and relaunch → continue; Home key + process killed in background → relaunch, no crash; crash log empty. Cold start 5.7 s, warm start 1.1 s on this software-rendered emulator while the PC was short of memory (not a real-phone number; Phase 4 measures on a real low-end phone). Screenshots: [docs/audit/phase1-screens/](docs/audit/phase1-screens/) (01–10 the journey, 20–23 small phone and tablet).

**Release APKs** (`assembleRelease -PchaupalTestSigning=true -PchaupalAbiSplits=true`), checked with `aapt2 dump badging` and `apksigner verify`: versionCode 1, targetSdk 36, minSdk 26; permissions INTERNET, VIBRATE (and the system's own DYNAMIC_RECEIVER_NOT_EXPORTED); `allowBackup=false`; cleartext traffic off; portrait; `appCategory=game`; signed with the debug certificate (expected for test builds).

**Play bundle and download size:** `./gradlew bundleRelease -PchaupalTestSigning=true` (what CI runs) → BUILD SUCCESSFUL in 12 m 55 s, `app-release.aab` 82.4 MB. `npm run size:check` on it: arm64-v8a ~14.4 MB, armeabi-v7a ~12.9 MB download, both OK against the 30 MB budget (x86 ~15.3 MB, x86_64 ~14.7 MB, emulators only).

**Release signing guard:** `./gradlew checkReleaseSigning` without a key or `-PchaupalTestSigning=true` fails with the instructions message.

## Plan status (IDs used in later phases)

**P0 — blocks release**
- [x] P0-1 Commit the October work in small commits (B2)
- [x] P0-2 Offline-only 1.0: online, coins, daily reward, leaderboard and the server setting are hidden in store builds; no network calls (B1, B9, B11, B12)
- [x] P0-3 Original adaptive icon (+ monochrome), 512 px store icon, launch splash (B3)
- [x] P0-4 Release build refuses to build without the upload key; `-PchaupalTestSigning=true` for test builds; keystore guide in RUNBOOK (B4)
- [x] P0-5 Portrait lock + `appCategory="game"`. Side-by-side table for wide windows (split screen, tablets). 640 dp content width on tablets (B6)
- [x] P0-6 Rule variants confirmed and documented (no engine change needed)
- [ ] P0-7 Re-verify release hardening on the final AAB + current Play target-API rule → Phase 3/6
- [ ] P0-8 Privacy policy + Data Safety → Phase 6

**P1 — should have**
- [x] P1-1 How to play: picture cards (8 Ludo, 6 Snakes) in en/hi/bho, read aloud on tap; "Learn in 1 minute" for new players
- [x] P1-2 "Leave this game?" on Back and 🏠; the computer pauses meanwhile. Also fixed B13 (🏠 stacked a second Home)
- [x] P1-3 Offline dice seeds from Android `SecureRandom`
- [x] P1-4 Phase 2 tests (see "Evidence"). Not done: the Java↔TS 1,000-game differential (online-only, deferred to the release that ships online)
- [x] P1-5 Responsive layout: wide-window table, tablet width cap. Seen on the emulator at small-phone (360×640 dp) and tablet (800×1280 dp) sizes, Home and game. The side-by-side wide layout is unit-tested only (split screen not tried on a device)
- [x] P1-6 CI: Prettier fixed, `size:check` added, CI bundle test-signed. Open: `npm audit` gate fails on React Native tooling → Phase 3
- [ ] P1-7 Crash reporting without our server: rely on Play vitals (ANR/crash) for 1.0; local crash capture stays on the phone → decide in Phase 4
- [ ] P1-8 Size/speed: download ~14.4 MB arm64, ~12.9 MB 32-bit (budget 30 MB) ✅; cold start/fps tuning → Phase 4
- [x] P1-9 Language "listen" now speaks with the phone's own text-to-speech; hidden where no voice exists (B10)
- [x] P1-10 Clean-up: Gradle 10 syntax, deprecated activity delegate, process-death crash guard, PROGRESS/TRACEABILITY marked stale. Open: Jest "worker did not exit" warning
- [ ] P1-11 Online-only items (turn countdown, rejoin after kill (B8), encrypted refresh token) → with the online release

**P2 — only with approval:** dark mode, match history, notifications, WhatsApp room links, ads, IAP, friends, voice chat, recorded voice prompts, Chaupar, Bagh-Bakri, more languages, daily streaks/achievements.

## Decisions

| Date | Decision | By |
|---|---|---|
| 2026-10-01 | Stack: React Native + Java/Spring Boot (replaces BRD's Unity + Nakama); ADR-0002 | Owner |
| 2026-12-12 | Q1 **No blocks**: two tokens of one colour can be captured together and never block | Owner delegated; recommendation applied |
| 2026-12-12 | Q2 **Three sixes**: the third six ends the turn; moves made with the first two sixes stand | Owner delegated; recommendation applied |
| 2026-12-12 | Q3 **Capture before home**: off | Owner delegated; recommendation applied |
| 2026-12-12 | Q4 **Release 1.0 is offline-only** (vs computer + pass-and-play, Ludo + Snakes). Online ships in a later update with hosting, domain, TLS and account deletion | Owner delegated; recommendation applied |
| 2026-12-12 | Voice sample (FR-02) uses the phone's built-in text-to-speech (free, on-device). Hindi voice reads Bhojpuri. The button is hidden where the phone has no voice | Lead engineer (keeps BRD FR-02 instead of removing the button) |
| 2026-12-12 | Tablets: portrait lock kept (games are exempt from Android 16's large-screen override via `appCategory="game"`); wide windows get a side-by-side layout | Lead engineer |
| 2026-12-12 | Store icon: original die-on-marigold design, generated by `mobile/scripts/make_icons.py` | Lead engineer (owner may replace) |
| 2026-10-01 | Rewarded "extra roll" ad only offline vs computer (when ads come) | Owner |
| standing | No paid entry, no cash prizes, no currency transfer (India Online Gaming Act 2025). **No real money anywhere in the app** | Owner (BUILD_PROMPT) |
| standing | Ask before adding any paid service; never commit secrets; never weaken tests | Owner |

## Known issues (live list)

| ID | Issue | State |
|---|---|---|
| B1 | Placeholder server `chaupal.example` | ✅ Fixed for 1.0: store builds never call a server |
| B2 | Uncommitted October work | ✅ Committed |
| B3 | Default Android robot icon | ✅ Fixed |
| B4 | Release build silently debug-signed | ✅ Fixed: refuses without the key |
| B5 | Back leaves a match without asking | ✅ Fixed |
| B6 | Landscape unplayable | ✅ Fixed (portrait lock + wide layout) |
| B7 | Background bot play | ✅ Not reproduced in Phase 0 (manual emulator check: timers pause in the background). Not in the automated E2E; keep as a UAT case (Phase 5) |
| B8 | Online match lost after app kill | Open, online-only (P1-11) |
| B9 | Developer server setting visible | ✅ Fixed |
| B10 | "Listen" button silent | ✅ Fixed |
| B11 | Profile uploaded on every launch | ✅ Fixed for 1.0 |
| B12 | 🪙 empty box on Android 8 | ✅ Fixed (💰) |
| B13 | 🏠 pushed a second Home over the game (Back returned into the finished table) | ✅ Fixed (popTo) |
| B14 | `npm audit --omit=dev`: 1 critical, 4 high in React Native CLI/Metro tooling; CI audit gate fails | Open → Phase 3 |
| B15 | Jest prints "a worker process has failed to exit gracefully" | Open, cosmetic → Phase 4 |

## Housekeeping note

Docker Desktop was started for the backend tests and is still running, and with it a container `audionotes-webui-1` that is not part of this project. Both stay as they are unless the owner says otherwise. The emulator is shut down after each session.
