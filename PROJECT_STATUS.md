# PROJECT_STATUS — Chaupal (Ludo) → Google Play release

**Read this first in every new session.** It is the single hand-over file: where the project stands, what is next, what was decided and what is still open.

| | |
|---|---|
| Last updated | 2026-12-14 (redesign round 2, steps 1–14, done) |
| Current phase | **Phases 1 and 2 done, owner feedback round 1 done, redesign round 2 (steps 1–14) done. Waiting for the owner to test the new APK and approve Phase 3** |
| Next action | When approved: Phase 3 (security review, `SECURITY_REPORT.md`) |
| Owner's test APK | `mobile/android/app/build/outputs/apk/release/app-arm64-v8a-release.apk` (41 MB, most phones), `app-armeabi-v7a-release.apk` (30 MB, old 32-bit phones), `app-universal-release.apk` (135 MB, any phone). Rebuilt 2026-12-14 after the sound fix, from commit `2d06520`. Debug-signed test builds: install by side-loading, never upload to Play. What to try: see "Redesign round 2" below |
| Full audit | [docs/audit/PHASE0_AUDIT.md](docs/audit/PHASE0_AUDIT.md). Phase 1 screenshots: [docs/audit/phase1-screens/](docs/audit/phase1-screens/). Feedback round 1 screenshots: [docs/audit/feedback1-screens/](docs/audit/feedback1-screens/). Redesign round 2: handoff in [docs/redesign/](docs/redesign/), E2E screenshots in [docs/audit/redesign-screens/](docs/audit/redesign-screens/) |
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

## Redesign round 2 (2026-12-13 to 12-14)

Brief and reference screens: [docs/redesign/](docs/redesign/) (copied from the owner's `Chaupal-redesign/` folder, which can now be deleted). One commit per step; tsc, eslint (0 warnings) and the full Jest run passed before each.

| Step | What changed | Commit |
|---|---|---|
| 1–2 | Tokens, 3D BigButton; Chaupal emblem and goti drawn in code (Skia); launcher and store icons | `bf91901`, `27a13b3` |
| 3 | Home hero scene (evening sky, toran, emblem, board, pawns) | `00354a8`, `59b42fd` |
| 4 | Game setup as a pop-up card over the dimmed Home | `cc39729` |
| 5 | Ludo table on the evening sky with corner dice docks | `708a5cf` |
| 6 | Mela sound set | `2d5561e` |
| 7 | Leave question as a full-width maroon banner | `c4889b5` |
| 8 | Snakes & Ladders on the same table (shared `GameTable`), board sized with its start tray | `a464644`, `2732ebd` |
| 9 | Result: reward card (+⭐, level bar) and seat-colour podium | `ea7d9ae` |
| 10 | Welcome with a real Continue / Play again button; 4 s first time a day, 2 s later | `040b3a0`, `26bbc80` |
| 11 | Language screen: emblem, three big buttons, "Made in India by Er. Rupam" | `64aeae2` |
| 12 | How to play: one picture card at a time, ◀ ▶, "Practise" at the end | `a585a32` |
| 13 | Settings: whole-row switches, language chips, board pictures, How to play, About with "Developer: Er. Rupam" | `28d4fd2` |
| 14 | Profile: saves by itself (no Save button), stat tiles | `6b556a7` |

Owner requests during the round:

- **App icon:** the owner's crown logo, by the owner's choice (`5c96244`). The in-app emblem stays the code-drawn one.
- **No voice** (`a078d16`): all spoken lines and 🔊 voice buttons removed; sound effects only. The voice modules stay in the code, unused.
- **Home like the owner's reference picture, reviewed by a senior-designer agent** (`5682d9a`): icon-first tiles, at most one short word per button. Online is the only "coming soon" tile (🔒 Soon, a toast when tapped). Not copied from the reference app: its look, crown, coins, shop, prices, tournaments, spin/claim, bottom tab bar and player counts (release 1.0 is offline-only, and the look must be our own).
- **"Pass N Play" instead of "Family"** (`413fe24`, `2b97745`): the tile and the setup step now say "Pass & Play" (hi "पास करो, खेलो", bho "पास करीं, खेलीं") with a 📲👥 picture. The owner's attached picture did not reach the assistant, so the icon is our own choice.

Checks at the end (2026-12-14, emulator `chaupal_lowend_api26`, Android 8.0, 1080×1920):

- Jest: **54 suites, 459 tests, all passed**. tsc and eslint clean.
- On-device E2E (`scripts/e2e_android.py`, x86_64 APK): **PASS, every step**; cold start 1.1 s, warm start 0.8 s (emulator).
- Largest font (scale 1.3) + animations off, in Hindi and Bhojpuri: Home, Settings, How to play, Language and Profile fit and read correctly; Home tiles visible.
- TalkBack labels (UI Automator dump): every Home button has a full spoken label (e.g. "Pass & Play. Pass one phone around", "Online · friends far away. Needs internet · coming soon").
- No coins, shop, prices or online play in the store build (screen test P0-2 and the dump).

What to test on the phone (Android 8, 5-inch, Hindi): the welcome on opening (greeting and button must show at once); Home tiles and the 🔒 Soon toast; a Pass & Play game to the result screen; Leave banner; Snakes board not covering the players; Settings switches and language chips; Profile name saved without a Save button.

## Owner feedback round 1 (2026-12-12, after the owner's phone test)

The owner tested the Phase 1–2 APK on a real phone (Hindi, 2 players) and asked for the changes below. All are done; the decisions are in "Decisions".

| Owner asked | What changed |
|---|---|
| Red "कोई चाल नहीं" (No move) was garbled; then: don't show it at all, only highlight that player's home | The "No move" message is gone. The board now marks whose turn it is: the active home glows with a gold frame and the other homes are softly dimmed. The garbling came from the zoom-in entrance (growing from nothing) on the text; text now fades or rises in instead (game notices, Leave dialog, result screen); only emoji and drawings still zoom |
| Big empty gaps above and below the board and players | Tall phones: the player chips sit directly above and below the board, and the group is centred together |
| Voice not working while playing | The game now speaks: "your turn" / "Ramesh, your turn" (pass-and-play), cuts, a token reaching home, three sixes, ladders and snakes, and the winner on the result screen. Silent when 🔊 sound is off or the new Settings → Voice switch is off |
| When a language is chosen, say "you have selected Hindi…" in a female voice | Choosing a language says, in that language, "You chose Hindi. Welcome to Chaupal!". The app picks a female voice where the phone labels its voices (Google and Samsung voices do), offline voices only, and tries Google's engine when the phone's default engine has no voice for the language. Settings shows "Get the voice" (opens the phone's voice download) when the phone has no voice for the chosen language |
| Auto-play on the first 6, or when only one move is possible | A move now plays by itself whenever the choice cannot matter: one movable token, or all movable tokens on the same square (e.g. all four in the yard on a 6) |
| Every player enters their name before each game, step by step, screen by screen | Game setup is now one question per screen with big picture cards and a pawn-on-a-track progress bar: number of players → names (every game; prefilled with last time's names) → colour → computer level → game length (Snakes: board). A tapped card moves on by itself; Back goes one question back; the Next/Start button is always in the same place at the bottom |
| "Start playing" button layout | The Start button is the fixed bottom button of the last question, never scrolled away |
| Square, attractive Ludo buttons; a more cinematic, smooth Home | Home opens on an evening sky over the village (toran, setting sun with slowly turning rays, stars). The four ways to play are big square tiles laid out like the four homes of a Ludo board (red, green, blue, yellow) around a spinning centre. Light status bar over the sky |
| A welcome when the app opens, so players get attached | Each launch greets the player by name for 4 s ("🙏 Namaste, Ramesh! Welcome back to Chaupal. Shall we play a game?"), spoken aloud; a tap skips it. Not shown right after the first language choice, which already speaks a welcome |

Not done, on purpose: recorded human voice lines (P2 "recorded voice prompts", needs approval and a voice artist); the phone's text-to-speech is used instead, so the voice quality and gender depend on the voices installed on the phone.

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
- New in feedback round 1: the welcome by name when the app opens; the spoken language choice; one question per screen before each game (names every time); the gold frame on the player whose turn it is; moves that play by themselves when there is only one choice; the voice during play (Settings → Voice; "Get the voice" appears if the phone has no voice for the language).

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

## Evidence (owner feedback round 1, all run on 2026-12-12)

**Mobile checks** (code as in commit `0bab0aa`):
- `npx tsc --noEmit`, `npx eslint . --max-warnings 0`, `npm run format:check`: all pass.
- `npx jest --coverage --maxWorkers=2`: **49 suites, 427 tests, all pass** in 204 s. Coverage, all files: 94.8 % statements, 88.8 % branches, 96.7 % functions, 94.7 % lines; `features/home` (welcome timing) and `features/setup` (question order) 100 %. Only the known B15 worker message.
- Screen tests (`src/test/storeBuild.screens.test.tsx`, 15 tests) now also cover: the chosen language is spoken (Bhojpuri) and no second greeting follows; welcome by name, spoken, closed by a tap or after 4 s; Settings voice switch and "Get the voice"; setup moves on by itself and Back goes one question back; Pass & Play names reach the game and are remembered.

**On-device E2E** (`mobile/scripts/e2e_android.py --apk …x86_64-release.apk`, emulator `chaupal_lowend_api26`, Android 8.0): **PASS, every step**, on the final build. Language → Home → How to play → vs Computer set up one question per screen (computers, name "Ramesh", colour, level, length) → game shows "Ramesh" and the gold frame on the red home → portrait lock → Leave question → Continue on Home → force-stop and relaunch: the evening-sky welcome "Namaste, Ramesh!" shows, a tap closes it, the game continues → process killed in the background: no crash. Cold start 2.2–2.8 s, warm start 2.1–2.5 s (emulator, not a phone figure). The script turns system animations off while it runs (B20) and restores them at the end (checked: all three scales back to 1). Screenshots: [docs/audit/feedback1-screens/](docs/audit/feedback1-screens/).

**Release APKs** (`assembleRelease -PchaupalTestSigning=true -PchaupalAbiSplits=true`): BUILD SUCCESSFUL in 3 m 10 s. arm64-v8a 40.2 MB, armeabi-v7a 29.7 MB, universal 134 MB, x86 41.8 MB, x86_64 41.0 MB.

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
| 2026-12-12 | No "No move" message; the active player's home is highlighted instead | Owner |
| 2026-12-12 | Auto-move whenever the choice cannot matter (one movable token, or all movable tokens on one square) | Owner asked for "first 6 or only one choice"; rule generalised by lead engineer (same squares = same result) |
| 2026-12-13 | App and Play icon = the owner's crown logo; no spoken voice anywhere (sound effects only); "Pass & Play" replaces "Family"; Online is the only "coming soon" item | Owner |
| 2026-12-12 | Voice = phone's own text-to-speech, female voice where the phone labels gender; recorded voices stay P2 | Lead engineer (no paid service, no audio files in the download) |
| 2026-12-12 | Setup asks for every player's name before each game (prefilled); names of pass-and-play friends are remembered on the phone only | Owner |
| 2026-12-12 | Welcome on every app launch, 4 s, tap to skip; not right after the first language choice | Owner asked; timing by lead engineer |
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
| B16 | "कोई चाल नहीं" garbled on the owner's phone (zoom animation on Devanagari text) | ✅ Fixed: message removed; no zoom-in entrance on text in the store-build screens |
| B17 | No voice during play on the owner's phone | ✅ Closed: the owner removed all voice (2026-12-13) |
| B18 | Screen tests hung when a test ended on Home with fake timers (React Native's `<StatusBar>` element defers its update with `setImmediate`) | ✅ Fixed: Home sets the status bar style directly on focus |
| B19 | With "Remove animations" on the phone (animator scale 0), Home showed no tiles, wordmark or question: Reanimated entrances never finished | ✅ Fixed: `useMotion()` (`core/design/motion.ts`) drops entrances under reduced motion, on every screen |
| B21 | The welcome showed only an empty purple screen on a slow start: its fade-in and the greeting's entrances waited for the animation thread, which was busy drawing Home | ✅ Fixed (`26bbc80`): the greeting is plain views, shown as soon as mounted |
| B23 | **No sound at all in release APKs** (taps, dice, turn bell, background tune): our `res/raw/keep.xml` was replaced by the `keep.xml` React Native's Gradle plugin generates, so resource shrinking removed every sound | ✅ Fixed (`ddbca69`): renamed `keep_sounds.xml`, a Jest test guards it; all 13 sound files checked inside every APK; tune and taps confirmed playing on the emulator. Also: every button now taps, and the turn bell rings on every person's turn (`2d06520`) |
| B22 | A dice roll once seemed to happen with no tap ("ghost roll"), seen a single time on the emulator during the redesign | Open: not reproduced; watch for it in the owner's test and UAT |
| B20 | The game's looping animations (dice pulse, glowing tokens) send accessibility events continuously, so UI Automator cannot dump the screen while a game is open | Open → Phase 4: check TalkBack on a real phone; consider stopping the loops while an accessibility service is on. The E2E works around it by turning system animations off |

## Housekeeping note

Docker Desktop was started for the backend tests and is still running, and with it a container `audionotes-webui-1` that is not part of this project. Both stay as they are unless the owner says otherwise. The emulator is shut down after each session.
