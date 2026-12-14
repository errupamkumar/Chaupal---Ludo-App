# Chaupal redesign: start here

This folder has everything Claude in VS Code needs to rebuild the Chaupal app screens.

| Folder / file | What it is |
|---|---|
| `HANDOFF.md` | The full spec: rules, colours, type, every screen with its code file, logo, goti, sounds, work order |
| `screens/` | A picture of every screen (11 screens + 3 Home states + Settings bottom) |
| `prototype/index.html` | Working prototype: open it in Chrome, click through every screen, play both games, hear the sounds |
| `assets/logo/` | App icon 512, logo 1200 (transparent), adaptive-icon foreground, logo code |
| `assets/goti-*.svg` | The four standing-pawn tokens |
| `sounds/res_raw/` | 12 new sounds (.ogg), ready for `android/app/src/main/res/raw/` |

## How to use it

1. Unzip this folder into your Chaupal repo as `docs/redesign/`.
2. Open the repo in VS Code and start Claude Code.
3. Paste prompt 0 once, then one step prompt at a time. After each step, test on your phone before the next.

---

### Prompt 0: set up (paste once)

```
Read docs/redesign/START-HERE.md and docs/redesign/HANDOFF.md fully, and look at every image in docs/redesign/screens/.
Open docs/redesign/prototype/index.html to see the exact colours, sizes and behaviour (read its CSS).
Then give me a short plan: which files you will change for each of the 10 steps in "Order of work", and anything in the current code that conflicts with HANDOFF.md.
Do not change any code yet. Keep every rule in "Rules Claude Code must keep".
```

### Step prompts (one at a time)

```
Step 1: Update mobile/src/core/design/tokens.ts and BigButton to match HANDOFF.md (colours, type scale incl. Wordmark 48 / Greeting 40 / Label 16, 6dp 3D edge, pressed state, SVG chevron). Then run npx tsc --noEmit, npx eslint . --max-warnings 0, npx jest and fix anything that fails.
```
```
Step 2: Add the logo and the goti. Make a <ChaupalEmblem rays? sub? /> component from docs/redesign/assets/logo/emblem.js and a <Goti seat size /> component from docs/redesign/assets/goti-*.svg, both with react-native-svg (no PNGs). Set the app icon and adaptive icon from docs/redesign/assets/logo/. Run the checks.
```
```
Step 3: Redesign Home to match screens/03-home.png, 03b and 03c: hero with emblem + tilted board + pawns, the 3-state button (Learn / Continue / Play again) using the logic in HANDOFF.md, plain-word mode tiles, the "No internet needed" pill and the locked Online row. All text from the i18n files in en, hi and bho. Keep testIDs. Run the checks.
```
```
Step 4: Turn game setup into the pop-up over Home (screens/04-setup.png): radio rows, auto-advance after 400ms, round Back, Next / Start game. Run the checks.
```
```
Step 5: Redesign the Ludo table (screens/05-game.png): corner dice docks with glass-lite style (no blur), names inside homes, standing pawns sorted by y, tap hint for the first 3 turns, active dock glow. Add the new sounds from docs/redesign/sounds/res_raw with token_step pitched per square as in HANDOFF.md. Game rules must not change. Run the checks.
```
```
Step 6: Leave banner (screens/06-leave.png) and Snakes & Ladders table (screens/07-snakes.png). Run the checks.
```
```
Step 7: Result screen with reward card and podium (screens/08-result.png). Clear the saved game when a match ends. Run the checks.
```
```
Step 8: Welcome (screens/02-welcome.png) and Language (screens/01-language.png, with "Made in India by Er. Rupam"). Run the checks.
```
```
Step 9: How to play, Settings (with the About card and "Developer: Er. Rupam") and Profile with auto-save (screens/09, 10, 10b, 11). Run the checks.
```
```
Step 10: Check the whole app against HANDOFF.md: largest phone font size, reduced motion, TalkBack labels, Hindi and Bhojpuri text in two lines, no coins anywhere. List anything still different from the screens and fix it.
```

## Ground rules to repeat if Claude drifts
- Own look only: nothing copied from other Ludo apps (no crown, no letters in balls, no pin tokens, no coins).
- No live blur. Android 8, 2 GB RAM, 30 fps.
- Every word from en / hi / bho files. Keep every testID and every test.

Developer: Er. Rupam
