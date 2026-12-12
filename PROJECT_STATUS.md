# PROJECT_STATUS — Chaupal (Ludo) → Google Play release

**Read this first in every new session.** It is the single hand-over file: where the project stands, what is next, what was decided and what is still open.

| | |
|---|---|
| Last updated | 2026-12-12 (Phase 0 finished) |
| Current phase | **Phase 0 — Discovery & Audit: done. Waiting for the owner to approve the plan and answer questions Q1–Q4 below** |
| Next action | When approved: Phase 1, starting with P0-1 (commit the uncommitted October work), then the other P0 items in order |
| Full audit | [docs/audit/PHASE0_AUDIT.md](docs/audit/PHASE0_AUDIT.md) — stack, build/run evidence, feature table, bugs, plan. Screenshots: [docs/audit/phase0-screens/](docs/audit/phase0-screens/) |
| Older history | [docs/PROGRESS.md](docs/PROGRESS.md) (M0/M1 log, stale after 2026-10-01), [docs/BRD.md](docs/BRD.md) |

## Phase tracker

| Phase | State | Owner approval |
|---|---|---|
| 0 Discovery & audit | ✅ Done 2026-12-12 | ⏳ waiting |
| 1 Complete development (P0 then P1) | Not started | |
| 2 Automated testing | Not started | |
| 3 Security review (SECURITY_REPORT.md) | Not started | |
| 4 Enhancement, performance, scalability | Not started | |
| 5 UAT preparation (UAT_TEST_PLAN.md) | Not started | |
| 6 Play release package (RELEASE_CHECKLIST.md) | Not started | |

## Project in one paragraph

React Native 0.87 app (TypeScript, Hermes, New Architecture) in `mobile/`, Android only, package `com.chaupal.app`, minSdk 26, targetSdk 36. Ludo (Classic 4-token, Quick 2-token, Team Up 2v2) and Snakes & Ladders, vs computer (easy/medium/hard) or pass-and-play for 2–4 players, in English, Hindi and Bhojpuri. The rules live in a pure engine (`mobile/src/games/ludo/engine/ludo.ts`) with a Java twin in `backend/`, proven identical by shared JSON fixtures in `rules-spec/`. A Java 21 / Spring Boot 4.1 backend (`backend/`) provides guest sign-in, server-authoritative online rooms and quick match, coins, daily reward, weekly leaderboard and crash reports. It has **never been deployed**, and the release build points at a placeholder domain (`chaupal.example`).

## How to build and test (all verified 2026-12-12)

```bash
# mobile checks (~2 min)
cd mobile && npx tsc --noEmit && npx eslint . --max-warnings 0 && npx jest --coverage
# Android release APK + AAB (~50 min on this PC: native code for 4 CPU types)
cd mobile/android && ./gradlew assembleRelease bundleRelease
# backend: start Docker Desktop first (Testcontainers), ~3 min
cd backend && ./gradlew build            # add: ./gradlew test --rerun  to force tests to run again
# emulator: AVD chaupal_lowend_api26 (Android 8.0, 2 GB)
D:/AndroidSdk/emulator/emulator.exe -avd chaupal_lowend_api26 -gpu swiftshader_indirect
D:/AndroidSdk/platform-tools/adb.exe install -r mobile/android/app/build/outputs/apk/release/app-release.apk
```
Windows notes: the Android SDK must be on a path without spaces (`D:\AndroidSdk`); Testcontainers needs `~/.testcontainers.properties` → `docker.host=npipe:////./pipe/dockerDesktopLinuxEngine`. The PC has ~2 GB free RAM while VS Code and Chrome are open, so run the Android build and the backend tests one after the other.

## Build evidence (Phase 0)

| Check | Result |
|---|---|
| `tsc --noEmit` | ✅ 0 errors |
| `eslint --max-warnings 0` | ✅ 0 problems |
| `prettier --check` | ❌ `jest.config.js`, `tsconfig.json` not formatted |
| `jest --coverage` | ✅ 37 suites / **346 tests passed** / 0 failed; `.ts` coverage 92.3 % statements, 87.5 % branches. Warning: one worker did not exit cleanly (open handle) |
| `npm audit --omit=dev` | ⚠️ 1 critical, 4 high, 3 moderate — all in React Native's dev/build tooling (Metro, CLI), not in the app bundle |
| `gradlew assembleRelease bundleRelease` | ✅ BUILD SUCCESSFUL (51 min). APK 133.8 MB universal, AAB 86.3 MB. 0 errors; deprecation warnings only |
| Release hardening | ✅ targetSdk 36, permissions INTERNET + VIBRATE only, cleartext off, backup off, R8 on, only launcher activity exported, **16 KB pages OK** (19/19 arm64 libs) · ❌ **signed with the Android debug key** |
| `gradlew build` + `gradlew test --rerun` (backend) | ✅ BUILD SUCCESSFUL; **324 tests, 0 failures**, 13 modules |
| Release APK on emulator (Android 8.0, 2 GB) | ✅ launches (cold start 3.5 s), full offline match flow works, kill + resume works · ❌ landscape unplayable · ❌ Back leaves match without asking · ❌ coin emoji shows as a box |

## Completion

**≈ 60 %** toward a Play-ready Ludo release (reasoning: audit §5). The engine and offline play are strong and well tested. Missing: store assets, release key, the online-server decision, portrait lock, and several polish and test items.

## Plan (IDs used in later phases)

**P0 — blocks release**
- [ ] P0-1 Review + commit the ~2,850 uncommitted lines from 2026-10-11 in small commits (B2)
- [ ] P0-2 Apply the release-scope decision (Q4). Offline 1.0: hide online, coins, daily reward, leaderboard and the server setting, and make no network calls until the player opens an online feature (B1, B9, B11, B12). Online 1.0: hosted backend + TLS + real domain
- [ ] P0-3 Original adaptive app icon + splash (B3)
- [ ] P0-4 Release signing: upload key outside git, Play App Signing; release build fails without the key (B4)
- [ ] P0-5 Lock portrait orientation (B6)
- [ ] P0-6 Implement the rule answers Q1–Q3 in both engines + fixtures
- [ ] P0-7 Re-verify release hardening on the final AAB + current Play target-API rule
- [ ] P0-8 Privacy policy + Data Safety (+ account deletion if online ships) — Phase 6

**P1 — should have**
- [ ] P1-1 How-to-play screen (en/hi/bho)
- [ ] P1-2 Back button / leave confirmation (B5)
- [ ] P1-3 Offline dice seed from Android `SecureRandom` via the existing native module (R1)
- [ ] P1-4 Phase 2 tests: chi-square dice, thousands of AI-vs-AI games, screen tests, E2E, Java↔TS differential ≥ 1,000 games, background/kill/rotate cases
- [ ] P1-5 Responsive check: small phone, large phone, tablet
- [ ] P1-6 Fix CI (Prettier, missing `size:check` script, audit gate); patch vulnerable dev deps
- [ ] P1-7 Crash reporting without our server (Play vitals; Crashlytics only with OK)
- [ ] P1-8 Size/speed: ARM-only store build, bundletool download size, cold start + fps on 2 GB emulator
- [ ] P1-9 Remove the silent "listen" button on the language picker (B10)
- [ ] P1-10 Clean-up: duplicate `CHAUPAL_BUILD_PROMPT.md`, committed `.jqwik-database`, stale PROGRESS/TRACEABILITY, Jest open handle, Gradle 10 deprecations
- [ ] P1-11 Online only: turn countdown, rejoin after app kill (B8), encrypted refresh token, Back keeps the seat

**P2 — only with approval:** dark mode, match history, notifications, WhatsApp room links, ads, IAP, friends, voice chat, recorded voice prompts, Chaupar, Bagh-Bakri, more languages.

## Decisions

| Date | Decision | By |
|---|---|---|
| 2026-10-01 | Stack: React Native + Java/Spring Boot (replaces BRD's Unity + Nakama); ADR-0002 | Owner |
| 2026-10-01 | Desi defaults: six to enter, extra turn on six/capture/home, third six forfeits the turn, 8 safe squares | Proposed in PROGRESS (Q10), never explicitly confirmed — re-asked as Q1–Q3 |
| 2026-10-01 | Rewarded "extra roll" ad only offline vs computer (when ads come) | Owner |
| standing | No paid entry, no cash prizes, no currency transfer (India Online Gaming Act 2025); coins are earned only. **No real money anywhere in the app today** | Owner (BUILD_PROMPT) |
| standing | Ask before adding any paid service; never commit secrets; never weaken tests | Owner |

## Open questions for the owner (answer before Phase 1)

1. **Blocks** (two tokens of one colour on a square): (a) no blocks — today's behaviour; (b) a pair cannot be captured but can be passed; (c) a pair cannot be captured **and** cannot be passed. *Recommendation: (a) for 1.0.*
2. **Three sixes**: today the third six ends the turn with no move, and moves made with the first two sixes stay. Alternative: undo every move of that turn. *Recommendation: keep today's rule.*
3. **Capture before home** (must cut a token before entering your home column): off today. *Recommendation: keep off.*
4. **Release scope for 1.0**: (a) offline only (vs computer + pass-and-play, Ludo + Snakes), online in a later update; (b) include online, which needs paid hosting in India, a domain + TLS, account deletion and more Data Safety items. *Recommendation: (a).*

## Known issues (live list — details in audit §4)

| ID | Issue | Plan item |
|---|---|---|
| B1 | Release build uses placeholder server `chaupal.example` | P0-2 |
| B2 | ~2,850 lines uncommitted (dated 2026-10-11) | P0-1 |
| B3 | Default Android robot icon | P0-3 |
| B4 | Release build signed with the debug key | P0-4 |
| B5 | Back button leaves a match without asking | P1-2 |
| B6 | Landscape unplayable (dice off-screen) | P0-5 |
| B7 | Background bot play — not reproduced, keep as a test | P1-4 |
| B8 | Online match lost after app kill | P1-11 |
| B9 | Developer server setting visible to players | P0-2 |
| B10 | Language picker "listen" button does nothing | P1-9 |
| B11 | App uploads profile name to the server on every launch, even offline-only players | P0-2 |
| B12 | 🪙 emoji is an empty box on Android 8 | P0-2 |

## Housekeeping note

For the Phase 0 tests I started Docker Desktop and the emulator. The emulator is shut down. Docker Desktop is still running, and with it a container `audionotes-webui-1` that is not part of this project. Both stay as they are unless the owner says otherwise.
