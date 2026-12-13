# Chaupal redesign: handoff for Claude Code

Give this folder to Claude Code in VS Code, opened in the Chaupal repo, and say for example: *"Read HANDOFF.md, then redesign screen 03 Home to match screens/03-home.png. Use the tokens and rules below."* Do one screen at a time, in the order of the plan at the end.

## What is in this folder

- `screens/`: one PNG per screen (411 × 731 dp, shown at 2×), plus `10b-settings-about.png` for the bottom of Settings.
- `prototype/index.html`: the working prototype. Open it in a browser: every screen is clickable, both games are playable and all sounds play. Its CSS has the exact colours, sizes and corner radii.
- `assets/goti-*.svg`: the four pawn tokens.
- `sounds/res_raw/*.ogg`: the new sound set, ready for `android/app/src/main/res/raw/`. `sounds/source/make_sounds.py` regenerates it.

## Rules Claude Code must keep

1. **Own look only.** Do not copy any other game's name, logo, crown, lettered balls, pin-shaped tokens, background art or comic font. The reference app was used for *layout patterns* only.
2. **No money in release 1.0.** No coins, prices, shop, 'More coins' or paid entry anywhere (India's Online Gaming Act 2025; release 1.0 is offline).
3. **Low-end phones.** Android 8 and 2 GB RAM, at least 30 fps. **No live blur (`backdrop-filter`, BlurView) anywhere.** Glass surfaces are faked with a semi-transparent fill + light edge.
4. **Picture, colour, word and voice** on every key action. Touch targets at least 48 dp; main buttons 56–76 dp.
5. **Three languages.** Every visible word comes from `core/i18n/locales/` (en, hi, bho). Allow two lines for Hindi and Bhojpuri.
6. **Motion that cannot break.** Text never scales. Entrances go through `useMotion()`. Loops only while the player needs them. Reduced motion turns them off.
7. **Game rules unchanged.** 6 to leave home, extra roll on 6, capture or home, third six ends the turn, stars and start squares are safe.
8. **Tests stay whole.** Keep every `testID`, or update the tests. Never delete or weaken a test.

## Design tokens (mobile/src/core/design/tokens.ts)

| Token | Hex | Use |
|---|---|---|
| background | #FFF4DE | parchment screens |
| backgroundDeep | #FBE6BF | 3D edge of light buttons and cards |
| surface | #FFFDF8 | cards, inputs |
| ink / inkMuted | #2B1D14 / #6B5444 | text, 2.5 dp outlines |
| primary / primaryDark | #B3261E / #7A1712 | maroon titles, Hindi button, leave banner |
| secondary / secondaryDark | #2E3A87 / #1C2456 | Next, English button |
| marigold / marigoldDark | #F4A300 / #B87500 | Play again, chosen state, badges |
| leaf / leafDark | #2F7D32 / #1D5220 | Start, Keep playing, switches on |
| highlight | #FFE14D | active dock glow, movable token ring |
| seat red / green / yellow / blue | #D32F2F / #2E7D32 / #F2A900 / #1E5BB8 | players |
| sky | #1E2560 → #3B2366 → #8E2A44 → #D9622B | hero, welcome, game table |

Type: Poppins only (Medium 500, SemiBold 600, Bold 700, ExtraBold 800). Display 44/60, Title 30/44, Heading 21/32, Body 17/26, Caption 14/20, Button 19/28; add Wordmark 48, Greeting 40, Label 16 to the scale.

3D button: face colour + 6 dp darker edge underneath + 2.5 dp ink outline; pressed = face moves down 5 dp. Corners 16/20/22 dp, pills fully round.

Glass-lite (game docks and title chip on the dark sky): fill white 18%→6% gradient, 1.5 dp border white 35%, 1 dp inner top highlight white 45%. The active dock uses a highlight #FFE14D border and glow. No blur.

## Screens

### 01 Language (first launch)

![01 Language (first launch)](screens/01-language.png)

Files: `features/onboarding/LanguagePickerScreen.tsx`

- Toran on top, the full Chaupal emblem with sun rays (ribbon in Hindi: लूडो · साँप-सीढ़ी).
- Three Large BigButtons: हिन्दी (Maroon), भोजपुरी (Leaf), English (Indigo); each has a 48dp round 🔊 button that plays a voice sample.
- NEW: the empty lower third now shows the game (tilted board + two dice, decorative, not tappable).
- Tap a language: speak 'You chose Hindi. Welcome to Chaupal!' and open Home (Welcome is skipped on this first launch).
- Small credit under the buttons: 'Made in India by Er. Rupam' (caption, muted ink).

### 02 Welcome (every launch)

![02 Welcome (every launch)](screens/02-welcome.png)

Files: `features/home/WelcomeOverlay.tsx`

- Full-screen evening sky, 🙏, 'नमस्ते, रमेश!' (40), 'Welcome back to Chaupal'.
- The old fake pill is now a REAL Marigold button: '▶️ Continue your game' only when a game is unfinished; otherwise '🔁 Play again' with last choices. Welcome is never shown to a brand-new player (first launch goes Language → Home).
- Closes by itself after 4 s on the first launch of the day, 2 s after that; a thin marigold bar shows the time left. Tap anywhere = Home.
- Reduced motion: no fade, the bar is hidden.

### 03 Home

![03 Home](screens/03-home.png)

![Home, unfinished game](screens/03b-home-unfinished-game.png) ![Home, finished game](screens/03c-home-finished-game.png)

Files: `features/home/HomeScreen.tsx · HomeHero.tsx · DuskSky.tsx · core/design/ModeTile.tsx`

- Hero (about 40% of the screen), layers that never overlap the controls: top bar (profile pill → Profile, ⚙️ → Settings); the Chaupal emblem (pavilion-dome crest, gold चौपाल, ribbon 'Chaupal · Ludo'); the tilted board behind it with standing pawns at the sides and a bobbing dice.
- The wide button under the question has THREE states, chosen from saved data: (1) New player, never played → Indigo '🎓 New here? Learn in 1 minute' → How to play. (2) A game was left unfinished → Marigold '▶️ Continue your game' + mode line. (3) Last game finished, nothing saved → Marigold '🔁 Play again' with last choices. 'Continue' never shows for new players or after a game ends.
- Mode names in plain words, picture first: 'Play with Computer' (You alone vs the phone), 'Play with Family' (Pass one phone around), 'Team Game' 2 vs 2 (You + a partner), 'Snakes & Ladders' (Climb up, slide down). Titles 16 Bold, lines 12 SemiBold at full opacity.
- Offline vs online is shown with a picture, not only words: a Leaf pill with a crossed-Wi-Fi icon 'No internet needed · Play on this phone' heads the four offline tiles. Online is a separate dashed row with a 🌐 globe, 'Needs internet · coming soon' and a 🔒 Soon tag (shows a toast, no screen in 1.0).
- Button text block takes all free width; the chevron is an SVG icon centred vertically, so labels never collide with it.
- Footer chips: भाषा · Language and How to play. No coins, no shop. Everything fits above the fold on 411x731 dp.

### 04 Setup pop-up

![04 Setup pop-up](screens/04-setup.png)

Files: `features/setup/GameSetupScreen.tsx · steps.ts · StepTrack.tsx · core/design/ChoiceCard.tsx`

- Setup is now a pop-up card over a dimmed Home (pattern from the reference), not a separate screen.
- Maroon header band with mini toran, the question (Title) + Hindi hint, step track squares, big radio rows (64dp) with a picture on the right.
- Tapping an answer auto-advances after 400 ms. Round ↩ Back + Indigo 'Next'; last step shows Leaf 'Start game ▶️'.
- vs Computer asks: how many computers, how clever. Pass & Play / Team Up / Snakes reuse the same pop-up with their own questions.

### 05 Ludo game table

![05 Ludo game table](screens/05-game.png)

Files: `games/ludo/screens/LudoGameScreen.tsx · LudoTable.tsx · board/LudoBoard.tsx`

- Evening-sky table with faint rangoli dots. Top bar: 🏠 (leave, asks first), mode name, 🔊.
- A dice dock in each corner beside its player (Raju/Meena top, You/Sonu bottom). Your dice is 76dp, others 58dp. The active dock glows yellow with a ◀ pointer; the roller's dice pops while rolling.
- Player names inside each home; homes not playing dim to 72%.
- First 3 turns: a 👆 'Tap here to roll' hint by your dice. When several tokens can move they pulse; with one choice the move plays by itself.
- Rules unchanged: 6 to leave home, extra roll on 6 / capture / home, third six ends the turn, stars and start squares are safe.
- Glass-lite docks and title chip: semi-transparent white fill + 1.5dp light edge + inner highlight on the dark sky. No live blur (too heavy for 2 GB phones).
- Tokens are standing pawns (round head, collar, flared body, wide base) with seat-colour gradients and a thin ink edge, drawn in code from assets/goti-*.svg. Pawns further down the board draw on top.

### 06 Leave this game? (banner)

![06 Leave this game? (banner)](screens/06-leave.png)

Files: `core/design/ConfirmDialog.tsx · games/core/useLeaveGuard.tsx`

- Full-width maroon banner with marigold edges across a dimmed table (pattern from the reference).
- Shows where the game waits: '📌 It waits on Home as ▶ Continue your game'.
- Buttons: Leaf 'Keep playing' first and biggest, 🔊 reads the question aloud, Surface 'Leave'. Back key / tap outside = stay. Computers pause.

### 07 Snakes & Ladders table

![07 Snakes & Ladders table](screens/07-snakes.png)

Files: `games/snakes/screens/SnakesGameScreen.tsx · SnakesTable.tsx`

- Same table as Ludo: corner docks, full-width 10x10 board, names by seat.
- Square number shown in each dock (📍 42). Events show as a 1.5 s marigold toast over the board and play ladder / snake sounds; no permanent status pill.
- Exact roll needed for 100. Six gives another roll.
- Glass-lite docks and title chip: semi-transparent white fill + 1.5dp light edge + inner highlight on the dark sky. No live blur (too heavy for 2 GB phones).
- Tokens are standing pawns (round head, collar, flared body, wide base) with seat-colour gradients and a thin ink edge, drawn in code from assets/goti-*.svg. Pawns further down the board draw on top.

### 08 Result

![08 Result](screens/08-result.png)

Files: `games/core/MatchResultScreen.tsx`

- Confetti once on a win (skipped under reduced motion), trophy in a glowing circle, headline (Display), cheer line.
- NEW reward card: avatar, +40 ⭐, 'Level 3 → 4', bar, '1 more win to Level 4!'.
- Ranking as a podium row in seat colours. Leaf 'Play again' (same players and colours) + Surface 'Home'.
- Lose state: 🙂 'Good try!', no confetti, reward card still shows XP for playing.

### 09 How to play

![09 How to play](screens/09-howto.png)

Files: `features/help/HowToPlayScreen.tsx`

- Header with back + 🔊. Chips: Ludo / Snakes & Ladders.
- One idea per card: big picture, 'STEP n OF 5' badge, short title, one line, big Leaf 🔊 that replays the voice (plays by itself when the card opens).
- Back / Next at the bottom, dots show progress. Last card: Leaf 'Practise with Dada' starts an easy game.

### 10 Settings

![10 Settings](screens/10-settings.png)

![Settings, bottom](screens/10b-settings-about.png)

Files: `features/settings/SettingsScreen.tsx`

- Sound & voice card: icon-first switch rows (icon disc turns marigold when on): Sounds, Music, Vibration, Voice reads aloud. The whole row is the touch target.
- Language chips: हिन्दी / भोजपुरी / English.
- Board look: three live mini-board previews (Classic, Royal, Festive), all free; chosen one is marigold with ✓.
- About and 'Get the voice' (when the phone has no voice) sit below in the same scroll.
- About card at the bottom: 'Chaupal v1.0 · offline' and the developer credit 'Developer: Er. Rupam' (from i18n, never typed into the screen).

### 11 Profile

![11 Profile](screens/11-profile.png)

Files: `features/profile/ProfileScreen.tsx`

- Large avatar with level badge, 'Level 3', XP bar, '120 / 200 ⭐ · 3 more wins to Level 4'.
- Name field saves by itself 600 ms after typing stops; a Leaf '✓ Saved' pill appears (and is spoken). No Save button.
- Face picker: 8 faces, 72dp, chosen one marigold, saves on tap.
- Stats tiles: Played, Won, Win rate.
**Home button logic (code):**

```ts
const state = savedGame && !savedGame.finished ? 'continue' : (stats.played > 0 ? 'playAgain' : 'learn');
// learn → Indigo '🎓 New here? Learn in 1 minute' → HowToPlay
// continue → Marigold '▶️ Continue your game' → resume savedGame
// playAgain → Marigold '🔁 Play again' → start lastSetup
// Clear savedGame when a match ends (win or lose).
```
## Logo and app icon

![Chaupal logo](assets/logo/chaupal-logo-1200.png)

An original emblem: a village chaupal pavilion dome (chhatri) with a kalash on top and a red cornice set with the four seat colours, sun rays, the word चौपाल in gold with a maroon edge and dark shadow, and a maroon ribbon (“Chaupal · Ludo”, or “लूडो · साँप-सीढ़ी” in Hindi). Do not change it toward any other game’s logo (no crown, no letters in coloured balls).

- `assets/logo/emblem.js`: the emblem as SVG code (`emblemSVG({id, noRays, sub})`); port the paths to react-native-svg. Text uses Poppins ExtraBold; for the app, convert the wordmark to outlines once in Figma or Inkscape.
- `assets/logo/chaupal-icon-512.png`: Play Store icon (512 × 512, full square; Google rounds the corners).
- `assets/logo/adaptive-foreground-432.png`: Android adaptive-icon foreground (emblem inside the 66% safe zone). Background layer: the board quadrants, or plain #1E2560.
- Placement: Home hero (no rays, 56% width), Language screen (with rays, 74% width), app icon and splash, Play Store feature graphic.

## Goti (token) design

Standing pawn, like a classic board-game piece: round head with a highlight, thin collar, flared body, wide base, soft shadow. Shaded with each seat colour; thin ink edge (#2B1D14 at 60%, 1 px at 22-unit width) so it reads on any square.

- Source art: `assets/goti-red.svg`, `goti-green.svg`, `goti-yellow.svg`, `goti-blue.svg` (viewBox `-12 -31 24 36`, origin = centre of the base).
- In the app draw it with react-native-svg / Skia from the same paths (no PNGs), one component `<Goti seat="blue" size={…} />`.
- Board: about 1.1 × cell tall, base centred 7 px below the cell centre; draw tokens sorted by y so lower ones overlap upper ones. Movable token: pulsing yellow ellipse at the base (not around the head).
- Docks: 24 × 38 dp. Home hero: four large pawns at the sides of the board.
- Gradients per seat (dark / light / base): red #8E1C1C / #FF8A7A / #D32F2F · green #174D1A / #7BD17F / #2E7D32 · yellow #A87400 / #FFDC70 / #F2A900 · blue #0F3A7A / #7DB0F5 / #1E5BB8.

## Developer credit

- Settings → About card: 'Developer' (caption) + **Er. Rupam** (Heading) with a 👨‍💻 avatar disc, under 'About Chaupal · v1.0 · offline'.
- Language screen (first launch): one muted caption under the buttons, 'Made in India by Er. Rupam'.
- Add both strings to en/hi/bho: `about.developer` = 'Developer' / 'डेवलपर' / 'डेवलपर'; `about.madeBy` = 'Made in India by {{name}}' / '{{name}} द्वारा भारत में बना' / '{{name}} के बनावल, भारत में'. Keep the name in one constant, `APP_DEVELOPER = 'Er. Rupam'`.
- Play Store listing: set the developer name to Er. Rupam in Play Console as well.

## Sounds (android/app/src/main/res/raw)

| File | When | Notes |
|---|---|---|
| dice.ogg | every roll | 0.55 s wooden dice clatter |
| token_step.ogg | each square a token moves | play with SoundPool rate 1, 1.125, 1.25, 1.5, 1.667, 2 (cycle) so a move climbs a tune; 150 ms per step |
| token_enter.ogg | token leaves home on a 6 | replaces old 'token enters board' |
| six.ogg | a 6 is rolled | |
| capture.ogg | a cut | vibrate 90 ms too |
| token_home.ogg | token reaches home | vibrate 50 ms |
| ladder.ogg / snake.ogg | Snakes & Ladders events | with a 1.5 s toast |
| your_turn.ogg | your turn starts | quiet (0.45) |
| win.ogg / losing.ogg | result screen | vibrate 180 ms on game end |
| tap.ogg | buttons, cards | quiet (0.6) |

Voice (TTS) ducks game sounds. `music_mela.ogg` stays as is. The whole set is 136 KB.

## Order of work (one step at a time, test on a 5-inch phone in Hindi after each)

1. tokens.ts + BigButton (6 dp edge, pressed state) + new type sizes
2. Home (hero layers that never overlap, 3-state Learn / Continue / Play again button, plain-word mode names, offline pill + online 'coming soon' row)
3. Setup pop-up over Home
4. Ludo table (corner dice docks, names in homes, glass-lite docks, tap hint) + sounds
5. Leave banner
6. Snakes & Ladders table
7. Result (reward card, podium)
8. Welcome (real Continue button, auto-close timer)
9. Language (game peek, credit line)
10. How to play, Settings (About + developer credit), Profile (auto-save)

After each step: `npx tsc --noEmit`, `npx eslint . --max-warnings 0`, `npx jest`, rebuild the APK, check on the phone, then update docs/ (the Chaupal current UI/UX design doc).