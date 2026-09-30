# Village Games for Android — Research & BRD

Oct 1, 2026 · @Rupam

## Executive summary

Build **Chaupal**: a free, lightweight Android app that bundles the board and card games villagers already play (Ludo, Chaupar, Bagh-Bakri, Carrom, Call Break, Snakes & Ladders) with a "Mera Gaon" village-building layer, voice chat and village-vs-village leaderboards. It earns from rewarded ads first, then sachet-priced purchases (₹10–₹199 via UPI/Google Play), a ₹49/month VIP pass and rural brand sponsorships.

Why this bet:
- **Demand is proven and rural.** Ludo King has been India's #1 game by downloads since 2017, board games are the #3 download genre, and 60%+ of Indian gamers live outside cities.
- **The legal lane is open.** Cash-prize games (online Rummy, Teen Patti, fantasy, paid Ludo) have been banned since August 2025; free social games are allowed. Millions of rural players lost their games overnight.
- **Nobody owns "desi" + monetization.** Not one culturally Indian game is in India's top 10 by revenue. Ludo apps win downloads but have a thin meta; Chaupal adds a progression layer (village building, festivals, cosmetics) that gives players something to spend on.

Headline plan: first market is the Hindi belt (Bihar, UP, Jharkhand, MP, Rajasthan) in Hindi and Bhojpuri. MVP in about 4 months with an 8-person team (approx. ₹45 lakh); soft launch in Bihar/UP in month 5; national launch in month 9. Base case at 1M monthly players: about ₹90 lakh/month revenue (conservative ₹21 lakh, upside ₹3.9 crore) — assumptions in the Monetization section.

## Rural India mobile gaming market

The audience is huge and mostly non-urban, but each player is worth little — so the product must be cheap to run, spread by word of mouth, and earn from ads and tiny purchases together.

| Fact | Value | Source |
|---|---|---|
| Gamers in India, CY2025 | 555 million (down 9% from 609M after the RMG ban) | Lumikai via Outlook Respawn |
| Video games market (ex-RMG), CY2025 | $1.5B, +17% YoY; projected $3.2B by 2030 | Lumikai via Outlook Respawn |
| Share of gamers outside urban areas | 60%+ (KPMG) | Adgully |
| Rural youth with smartphone access | ~90% (ASER 2024) | Kashmir Life |
| Villages with 3G/4G | 95% (6.1 lakh+ villages) | Insigghts India |
| Gamers preferring local-language games | 70%+; vernacular versions earn 2–3x ARPU in Tier-2/3/rural | Insigghts India |
| Tier-2/3 gamers responding well to in-game ads | 55% / 52% (Rukam Capital, 5,000+ surveyed) | Clear Cut |
| Payer conversion; ARPPU | 25% overall; $15 mid-core vs $3 casual | Lumikai via Outlook Respawn |
| India eCPM | $1.10 all formats; $2.43 rewarded video | Lumikai via Outlook Respawn |
| Payments | 83% of users pay via UPI or wallets | GameDev Reports (Lumikai/Google) |
| Typical gamer | 86% male, 77% aged 18–34 | GameDev Reports (Sensor Tower) |

What this means for the product:
- **Device reality.** Entry-level Android phones, small storage and patchy data; heavy graphics cause crashes, battery drain and early drop-off. Keep the first download small (≤15 MB of onboarding assets is the practitioner guideline) and play offline (ProductGrowth).
- **Login.** No passwords: one-tap Google/Truecaller or phone OTP with auto-read.
- **Ads are not a dirty word here.** Rural players accept rewarded ads, and at $2.43 rewarded eCPM India is ad-monetizable at scale.
- **Women and older players are the white space.** The core gamer is a young man, but Ludo King pulled in 45+ players and families — the audience a desi board-game hub is built for.

## What villagers actually play

Village time goes to three things: board and card games played in a group (Ludo, carrom, taash, chaupar), street sports needing almost no equipment (gilli-danda, lagori, kabaddi, kanche, cricket), and — on phones — Ludo, desi vehicle simulators and cricket. The common thread is **social play with family and neighbours**, not solo high scores.

**Traditional games (offline)**

| Game | What it is | Where / who | Mobile fit |
|---|---|---|---|
| Ludo / Pachisi / Chaupar | Race-around-the-board dice game; Chaupar uses cowrie shells and appears in the Mahabharata | Everywhere; all ages, families, women | Proven (Ludo King); Chaupar is a fresh desi variant |
| Carrom | Flick-the-striker board game | Verandas, tea stalls, youth clubs | Proven (Carrom Pool is a top download) |
| Taash — Call Break, 29, Teen Patti | Trick-taking and rummy-style card games | Men at the chaupal, festivals | Call Break / 29 safe as social games; Teen Patti only without stakes (see Compliance) |
| Bagh-Bakri / Bagh-Chal | Tigers-vs-goats strategy on a chalk grid | UP, Bihar, Nepal | Cheap to build, new to mobile players |
| Snakes & Ladders (Moksha Patam) | Dice race, originally a moral lesson game | Kids and families | Easy kids/family mode |
| Pallanguzhi (Mancala) | Seeds-in-pits counting game | South India, festivals | Regional mode for later |
| Gilli-danda | Strike a small stick with a big one, run before it is caught | Rural boys; Bihar, UP, Punjab, Pakistan, Nepal | Arcade mini-game (swipe-to-strike) |
| Lagori / Pithoo | Knock down 7 stacked stones with a ball, rebuild before being hit | Villages and school grounds | Arcade mini-game |
| Kabaddi, Kho-kho | Team tag-and-raid sports | Every village; Pro Kabaddi raised its profile | Arcade later; licensing-free |
| Kanche (marbles), Lattoo (tops), kite-flying | Physics toys | Kids; kites peak on Makar Sankranti | Seasonal events |

Sources: Homegrown, Tayyari Jeet Ki, Baby Forest.

**On the phone (what rural India downloads)**
- **Ludo King** — #1 download in India since 2017, 1.25B+ total downloads; wins on nostalgia, family messaging and **voice chat** (Sensor Tower via GameDev Reports). At its peak it had 185M MAU and 50+ minutes of daily play per player (Unity case study). People in small Bihar towns like Samastipur play it together in the street, as a group activity (Medium).
- **Desi simulators** — driving/flight simulators are India's #1 download genre; Indian Bikes Driving 3D is a top-10 download and Indian Vehicles Simulator 3D has 50M+ installs with tractors, harvesters, Holi, Diwali crackers and **tochan** (tractor tug-of-war) (Google Play).
- **Board and cricket** — Carrom Pool, Cricket League and (before the ban) Zupee/WinZO Ludo sat in the national top downloads.
- **Where the money is** — Free Fire, BGMI, Coin Master, Candy Crush, eFootball top revenue. Downloads are desi; revenue is global franchises with deep progression.

Takeaway: players love desi, social, low-spec games, but those games leave money on the table. The opportunity is desi content **plus** a real progression and spending layer.

## Lessons from villages abroad

In every emerging market we looked at, the local "national" table game, digitized with social tables and voice, beats generic casual games in its home country — and the money comes from social features, not the rules.

| Country | Village favourite | Mobile winner | Lesson for Chaupal |
|---|---|---|---|
| Indonesia | Domino (gaple, QiuQiu) | Higgs Games Island: #1 grossing, #3 installs in 2026 | A local table game plus a hub of casual mini-games (Ludo, word games) can out-earn global hits. Its gambling-style chips are what we must not copy in India. |
| Nigeria | Whot ("national card game"), Ludo | Local Whot and Naija Ludo apps chart; Maliyo Games built Whot King and Crazy Ludo | A culturally owned card game travels well on low-end phones; Maliyo's Ludo found most players in India, Pakistan and Saudi Arabia. |
| Africa / Middle East | Ludo, dominoes | Yalla Ludo – Ludo & Domino was a top-3 grossing app in Africa in 2022 | Voice rooms and virtual gifting monetize board games far better than ads alone. |
| Brazil / South America | Truco (rowdy bluffing card game), dominoes | Many free Truco apps with offline AI + online tables | Banter is the product: quick-chat emotes, team play, offline AI for weak networks. |
| Nepal, Bangladesh, Pakistan | Ludo, carrom, Bagh-Chal, gilli-danda, kabaddi | Ludo King dominates | Same games and languages next door: cheapest expansion after India. |

Three design rules follow: (1) lead with the game people already know the rules of; (2) make the table social — voice, emotes, gifts, friends; (3) put a progression layer around the matches so spending has a purpose.

## Game ideas and shortlist

Chaupal scores highest because it combines the most familiar games with the deepest monetization at a moderate build cost; the other strong ideas become mini-games or seasonal events inside it rather than separate apps.

Scores are 1–5 (5 = best; for build cost, 5 = cheapest). Total is out of 25.

| Idea | What it is | Familiarity | Low-end fit | Social / viral | Monetization depth | Build cost | Total | Verdict |
|---|---|---|---|---|---|---|---|---|
| **Chaupal** | Hub of desi board + card games, voice chat, "Mera Gaon" village building, village leaderboards | 5 | 5 | 5 | 4 | 3 | **22** | **Build first (flagship)** |
| Gali Cricket & Gilli-Danda | One-thumb arcade: swipe to strike, run before the catch | 5 | 5 | 4 | 3 | 4 | 21 | Mini-games in Chaupal (Phase 4) |
| Patang Bazi | Kite-fighting duels, cut-the-string | 4 | 5 | 4 | 3 | 4 | 20 | Makar Sankranti event |
| Khet Kisan | Farming and mandi tycoon: seasons, crops, tractor, mandi prices | 5 | 4 | 3 | 5 | 3 | 20 | Second title (after Chaupal pays back) |
| Antakshari / Gaon Quiz | Voice song-chain and GK quiz rooms | 4 | 5 | 5 | 2 | 4 | 20 | Social mode (Phase 4) |
| Tractor Tochan | Multiplayer tractor tug-of-war and trolley races | 5 | 3 | 4 | 3 | 3 | 18 | Mini-game (Phase 4) |
| Lagori & Kanche | Physics mini-games | 4 | 5 | 3 | 2 | 4 | 18 | Mini-games |
| Kabaddi Raid | Arcade raid-and-return | 4 | 4 | 3 | 3 | 3 | 17 | Later |
| Teen Patti / Rummy with coins | Classic card games with coin pots | 5 | 5 | 5 | 5 | 4 | — | **Reject**: purchasable coins used as stakes can count as "other stakes" under the 2025 Act |

Why Chaupal over a standalone Ludo clone: Ludo alone is a crowded, low-ARPU fight with Ludo King. Chaupal wins on (1) **variety** — Chaupar, Bagh-Bakri and Call Break are unserved; (2) **identity** — your village, your language, your festival; (3) **a spend layer** — village building and cosmetics lift casual ARPPU toward mid-core levels.

## Business Requirements (BRD)

### 1. Business objectives
- Reach **1 million monthly active players** within 12 months of national launch, 60%+ from rural and Tier-3 districts.
- Reach **₹1+ ARPDAU** blended (ads + purchases) by month 12 and break even on operating cost by month 15.
- Build a reusable desi-games platform (accounts, social, economy, live-ops) that later titles such as Khet Kisan plug into.
- Stay fully compliant as an **online social game** under the Promotion and Regulation of Online Gaming Act, 2025 and Rules, 2026.

### 2. Scope

**In scope (Year 1)**
- Android app (Android 8.0+, 2 GB RAM phones); no iOS in Year 1.
- Games: Ludo (desi rules), Chaupar, Bagh-Bakri, Snakes & Ladders, Carrom, Call Break; later Gilli-danda, Gali Cricket, Patang, Antakshari.
- Modes: vs computer (offline), pass-and-play on one phone (offline), online 2–4 players, private rooms with friends.
- Social: voice chat, quick-chat emotes in local languages, friends, WhatsApp invites, village/pincode leaderboards.
- Meta: "Mera Gaon" village building, daily rewards, festival events, season pass.
- Monetization: rewarded and capped interstitial ads, in-app purchases via Google Play Billing (UPI), VIP pass, brand sponsorships.
- Languages: Hindi, Bhojpuri, English at MVP; Bengali, Marathi, Telugu, Tamil, Kannada, Odia, Punjabi, Gujarati by national launch.

**Out of scope**
- Any cash prize, paid-entry tournament, withdrawal, or coin trading/gifting that converts to money.
- iOS, PC and web (review after Year 1).
- User-generated content and open text chat with strangers (safety cost too high for Year 1).

### 3. Target users

| Persona | Profile | Needs | Design response |
|---|---|---|---|
| Ramesh, 24 | Farm worker / seasonal migrant, Bihar; ₹8–10k phone; plays Free Fire and Ludo; Bhojpuri speaker | Quick matches with friends back home; bragging rights | Private rooms, WhatsApp invites, village leaderboard, Bhojpuri voice lines |
| Sunita, 38 | Homemaker, UP; shared family phone; limited reading | Play Ludo with her sister in another village; simple, safe | Icon-first UI, voice tutorial, friends-only voice chat, big buttons |
| Babulal, 56 | Kirana shop owner, Rajasthan; plays taash at the chaupal | Card games he knows; readable text; no confusing shop | Call Break / 29, large fonts, offline vs computer, clear prices in ₹ |
| Pinky, 15 | Student, MP; phone after school | Fun with classmates; festival events | Under-18 mode: no voice with strangers, spending limits, playtime reminders |

### 4. Functional requirements

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-01 | One-tap sign-in (Google, phone OTP with auto-read, Truecaller); guest play without sign-in | Must | 1 |
| FR-02 | Language picker on first launch with voice sample; switch any time | Must | 1 |
| FR-03 | Ludo with desi house rules (e.g. extra turn on six, safe squares, optional "no entry without six") | Must | 1 |
| FR-04 | Chaupar with cowrie-shell dice and Bagh-Bakri (tigers vs goats) | Must | 1 |
| FR-05 | Snakes & Ladders (family/kids mode) | Should | 1 |
| FR-06 | Offline vs computer (3 difficulty levels) and pass-and-play on one phone | Must | 1 |
| FR-07 | Online 2–4 player matchmaking and private rooms by 6-digit code | Must | 1 |
| FR-08 | Reconnect to a match after a network drop within 60 s; bot takes the turn meanwhile | Must | 1 |
| FR-09 | Rewarded ads (extra dice roll, double coins, free spin) and interstitials capped at 1 per 3 matches | Must | 1 |
| FR-10 | Daily login reward and free daily "match tickets" | Must | 1 |
| FR-11 | Voice chat in private rooms and with friends; mute/report per player | Must | 2 |
| FR-12 | Quick-chat emotes and voice lines per language | Must | 2 |
| FR-13 | Friends list, WhatsApp invite links with deep link into the room | Must | 2 |
| FR-14 | Village / pincode / district leaderboards (weekly) | Must | 2 |
| FR-15 | Carrom (physics) and Call Break (4-player cards) | Must | 2 |
| FR-16 | Shop: gem packs (₹10–₹199), VIP pass (₹49/month), cosmetics, remove-ads | Must | 2 |
| FR-17 | "Mera Gaon" village building with 12 plots and upgrade levels | Must | 3 |
| FR-18 | Festival events and season pass (₹99) with free and paid tracks | Must | 3 |
| FR-19 | Virtual gifts between friends (cosmetic only, not convertible or re-tradeable) | Should | 3 |
| FR-20 | Sponsored items and events (e.g. a brand's tractor in Mera Gaon, a seed brand's harvest event) | Should | 3 |
| FR-21 | Arcade mini-games: Gilli-danda, Gali Cricket, Patang, Tractor Tochan | Could | 4 |
| FR-22 | Under-18 mode: no stranger voice, daily spend cap, playtime reminders | Must | 2 |
| FR-23 | Remote config, A/B testing and live-ops calendar without an app update | Must | 2 |

### 5. Non-functional requirements

| Area | Requirement |
|---|---|
| Size | Base download ≤ 30 MB; later games and languages via Play Asset Delivery on demand |
| Devices | Android 8.0+ (API 26), 2 GB RAM; tested on the 10 most common sub-₹10k phones in the Hindi belt |
| Performance | Cold start ≤ 5 s on a 2 GB phone; 30 fps minimum; battery ≤ 8% per 30 min |
| Network | Online match playable on unstable 3G; turn-based sync; data per online Ludo match target ≤ 1 MB (voice extra) |
| Offline | All vs-computer and pass-and-play modes fully offline; progress syncs later |
| Reliability | Crash-free users ≥ 99.5%; ANR rate < 0.47% (Play Store bad-behaviour threshold) |
| Backend | Servers in India (Mumbai region); p95 match latency < 150 ms; scale to 50k concurrent players |
| Security & fair play | Server-authoritative dice and card shuffles; anti-cheat checks; no rooted-device exploits for coins |
| Privacy | Compliant with the DPDP Act 2023: minimum data, consent screen, delete-account option; no contact list upload |
| Accessibility | Touch targets ≥ 48 dp; readable at 5-inch screens; every key action has an icon and a voice prompt |

## Monetization and revenue model

At 1 million monthly players the base case earns about **₹90 lakh a month**: roughly three-quarters from rewarded ads, the rest from small purchases and brand sponsorships. Ads pay the bills from day one; purchases grow as the village-building layer matures.

**Revenue streams**

| Stream | How it works | Price / rate | Starts |
|---|---|---|---|
| Rewarded video | Opt-in: extra roll, double coins, free spin, speed up a village build | India rewarded eCPM ~$2.43 | Phase 1 |
| Interstitial | Between matches, max 1 per 3 matches, never mid-game | India all-format eCPM ~$1.10 | Phase 1 |
| Gem packs | Sachet pricing via Google Play Billing (UPI) | ₹10, ₹29, ₹49, ₹99, ₹199 | Phase 2 |
| VIP pass | No interstitials, +50% daily coins, VIP frame, extra daily spin | ₹49 / month | Phase 2 |
| Remove ads (one-time) | Removes interstitials; rewarded stays optional | ₹149 | Phase 2 |
| Cosmetics | Dice, boards, strikers, avatars (pagdi, saree, gamchha), village decorations | ₹10–₹99 each | Phase 2 |
| Festival season pass | Free + paid track per festival (Chhath, Diwali, Holi, Baisakhi, Pongal, Eid) | ₹99 per season | Phase 3 |
| Brand sponsorships | Branded tractor/seed/fertilizer/FMCG items and events in Mera Gaon; rural brands already use games (Mahindra's Khet Ka Khiladi) | ₹2–10 lakh per campaign (assumed) | Phase 3 |
| Virtual gifts | Send a cosmetic gift to a friend in a room (Yalla-style) | ₹10–₹49 | Phase 3 |

**Scenarios at month 12 after national launch (monthly revenue)**

| Scenario | MAU | DAU / MAU | Ads / DAU / day (rewarded + interstitial) | Paying users (monthly) × avg spend | Ads | Purchases (net of 15% Play fee) | Sponsorship | Total |
|---|---|---|---|---|---|---|---|---|
| Conservative | 5 lakh | 20% | 3 + 1.5 | 1% × ₹100 | ₹17 lakh | ₹4 lakh | — | **₹21 lakh** |
| Base | 10 lakh | 25% | 4 + 2 | 1.5% × ₹120 | ₹67 lakh | ₹15 lakh | ₹8 lakh | **₹90 lakh** |
| Upside | 30 lakh | 30% | 5 + 2 | 2% × ₹150 | ₹2.9 crore | ₹77 lakh | ₹25 lakh | **₹3.9 crore** |

Assumptions: 85% ad fill; rewarded eCPM $2.43 (upside/base) or $2.00 (conservative); interstitial eCPM $1.10 (or $1.00); ₹88 per US$; purchase figures before GST. Monthly payer rates of 1–2% are deliberately far below Lumikai's 25% all-genre conversion, because rural casual players pay less often and less. Ads formula: DAU × ads per DAU × fill × eCPM ÷ 1,000 × 30 days.

**Rules that keep the model legal** (see Compliance): no paid entry to any match, no cash or cash-equivalent prizes, coins and gems cannot be withdrawn, sold or transferred, and purchased currency never goes into a match pot. Purchases buy cosmetics, convenience and village items only.

## Game design

Chaupal is a village square on your phone: short social matches of familiar games, wrapped in a village you build and show off. The loop below is the whole design in one picture; the rest of this section fills in each part.

Chaupal core loop · 6 steps, 1 monetization touchpoint

Players earn on every match, so losing still moves the village forward; ads and gems only speed the loop up, they never gate it.

### Games and modes (launch set)

| Game | Players | Match length | Notes |
|---|---|---|---|
| Ludo | 2–4 | Quick 5–8 min (2 tokens); Classic 15–20 min | Desi house-rule toggles; team mode (2v2) |
| Chaupar | 2–4 | 15–20 min | Cowrie-shell throw animation; cross-shaped cloth board |
| Bagh-Bakri | 2 | 5–10 min | Tigers vs goats; strong AI for solo play |
| Snakes & Ladders | 2–4 | 5 min | Kids/family mode; Moksha Patam art |
| Carrom (Phase 2) | 2 or 4 | 8–12 min | Simple 2D physics; flick-and-aim with guide line |
| Call Break (Phase 2) | 4 | 10 min | Bots fill empty seats instantly |

Every game has: vs computer (offline), pass-and-play (offline), online quick match, and private room with a 6-digit code or WhatsApp link.

### Economy
- **Sikke (coins)** — earned from every match, daily reward and rewarded ads; spent on village builds and basic cosmetics.
- **Heere (gems)** — premium; bought in ₹10–₹199 packs or earned slowly (level-ups, events); spent on premium cosmetics, build speed-ups, season-pass tiers.
- **League tickets** — 5 free a day, +1 per rewarded ad; used for weekly Village League matches. Never sold for money.
- **Hard rule:** no currency is ever staked in a match, withdrawn, sold or transferred between players. Match rewards come from the game, not from other players.

### Mera Gaon (meta layer)
- 12 plots, each with 5 upgrade levels: Ghar (home), Chaupal (the tree platform where friends appear), Khet (field), Handpump/Kuan, Tractor shed, Dairy, School, Panchayat Bhavan, Kirana shop, Pond, Bus stand, Mela ground.
- Each upgrade unlocks something: a new board, a dice skin, an avatar item, a new game, or a festival stall.
- Friends' avatars sit at your chaupal; tap one to invite them to a match.
- Village level feeds the **pincode/district leaderboard** — "our village vs the next village" is the key social hook.
- Sponsored plots (Kirana shop, Tractor shed) carry brand items in Phase 3.

### Live-ops and festivals

A festival event runs roughly every 4–6 weeks, each with a themed board, limited cosmetics and a ₹99 pass: Makar Sankranti/Lohri/Pongal (kites, Patang mini-game), Holi (colour dice), Baisakhi, Eid, Raksha Bandhan (sibling rooms), Chhath (strong in Bihar/UP), Diwali (diya boards), plus IPL-season cricket themes without team or league logos.

### Art and audio
- Flat, bright 2D art built on regional folk styles — Madhubani (Bihar), Warli (Maharashtra), Gond (MP), Pattachitra (Odisha) — commissioned from local artists, which is also a marketing story.
- High contrast, readable in outdoor sunlight on a 5-inch screen.
- Dhol, shehnai and tumbi loops; voice lines per language (a Bhojpuri "goti kat gayi!" on a capture). Audio compressed as OGG, downloaded per language.

### UX for first-time and low-literacy players
- From app open to first match in 3 taps; no sign-up needed to play offline.
- Every button has an icon, a colour and a voice prompt; prices shown as ₹ numbers.
- Voice-led tutorial with a finger animation; tutorial is one real match against a friendly bot.
- Big dice button bottom-centre for one-handed play; every purchase confirmed with the ₹ price spoken aloud.

## Phase-wise development plan

The plan spends little until players prove they like the game: about ₹45 lakh gets to a playable MVP, and the bigger marketing spend only starts after the Bihar/UP soft launch clears its retention gate.

Chaupal roadmap · 5 phases, 4 gates · dates assume kickoff on 12 Oct 2026

Each gate is a go/no-go review: miss it and the team fixes the product (or pivots the game mix) before spending on the next phase.

### Team, cost and deliverables per phase

| Phase | Team (FTE) | Approx. cost | Key deliverables |
|---|---|---|---|
| P0 Discovery | 4: producer, game designer, UX researcher, artist | ₹6 lakh | Field report; 3 validated games; art style board; device test list; name and logo |
| P1 MVP build | 8: producer, designer, 2 Unity devs, backend dev, 2D artist, UI/UX, QA | ₹32 lakh (+20% contingency → ~₹45 lakh with P0) | Android build ≤ 30 MB; 4 games; offline + online + private rooms; 3 languages; ads SDK; analytics and crash reporting; closed beta with 500 players |
| P2 Soft launch + social | ~10: + Unity dev, community/live-ops manager, part-time analyst | ₹34 lakh incl. ₹10 lakh test marketing | Play Store live in Bihar/UP; voice chat; friends and WhatsApp deep links; Carrom; Call Break; shop, VIP pass; leaderboards; under-18 mode; A/B testing |
| P3 Mera Gaon + national | ~12: + artist, brand-partnerships lead, localisation vendors | ₹88 lakh incl. ₹40 lakh marketing | Mera Gaon; first festival pass; gifts; 11 languages; national launch; first sponsor campaign |
| P4 Scale and expand | 12–15 | ~₹1.4 crore team cost, marketing funded from revenue | 4 arcade mini-games; Antakshari/quiz rooms; Nepal, Bangladesh, Nigeria (Whot + Ludo) builds; Khet Kisan pre-production |

Costs assume an average fully loaded salary of about ₹1.1 lakh per person per month for a mixed team based in a Tier-2 city or remote; they are planning estimates, not quotes.

### Technology choices
- **Engine:** Unity LTS, 2D URP — one codebase, proven for low-end Android (Ludo King is built on Unity).
- **Backend:** Nakama (open-source game server: auth, realtime matches, leaderboards, friends, wallets) on AWS or GCP Mumbai; Redis for match state.
- **Voice:** Agora or Vivox, Opus codec at low bitrate; push-to-talk option to save data.
- **Ads:** AppLovin MAX mediation with AdMob, Unity Ads, Meta and InMobi.
- **Payments:** Google Play Billing (supports UPI).
- **Data:** Firebase Analytics + Crashlytics, Remote Config for live-ops; BigQuery for cohorts.
- **Size control:** Play Asset Delivery for extra games, languages and festival art; sprite atlases, compressed textures, OGG audio.

## Compliance, risks and KPIs

### Legal compliance (India)

Chaupal must be an **online social game**, never an online money game. The Promotion and Regulation of Online Gaming Act, 2025 bans any game where users pay fees or stakes expecting monetary gain — skill or chance alike — and its definition of "other stakes" covers virtual coins or tokens bought with money. Penalties reach 3 years' jail and a ₹1 crore fine for offering such games (Drishti IAS, Cyril Amarchand Mangaldas). Social games may charge one-time or subscription fees if there is no wagering (Trilegal). The Online Gaming Rules, 2026 are now in force, with a regulator (OGAI) and a National Online Social Games and E-sports Registry (Wikipedia).
- ☐ No paid entry, no cash or cash-equivalent prizes, no withdrawal, no player-to-player transfer of currency
- ☐ Purchased gems never used as a stake or match entry; match rewards come from the game only
- ☐ No loot boxes with paid random rewards (the Act's wide definition may reach them); show exact contents instead
- ☐ Legal opinion from a gaming lawyer before Phase 2 launch; register with the national registry if the Rules require it for this category
- ☐ Google Play: avoid the "simulated gambling" rating by not building casino-style Teen Patti/slots
- ☐ DPDP Act 2023: consent screen, data minimisation, account deletion, verifiable parental consent flow for under-18 players
- ☐ Voice chat safety: report/mute, friends-only by default for under-18s, moderation of reported clips

### Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Ludo King and clones outspend us on marketing | High | High | Differentiate on desi variety, Mera Gaon and village leaderboards; grow through WhatsApp invites and local creators, not paid installs |
| Low ad eCPM and low payer rate in rural cohorts | High | High | Hybrid model from day one; sponsorships from rural brands; ARPDAU tracked from soft launch gate |
| Regulator treats a feature as a money game | Low | Very high | No stakes or prizes by design; legal review of every economy change |
| Crashes and slow loads on cheap phones | Medium | High | Device lab of top 10 phones; size budget per release; crash-free gate |
| Toxic or unsafe voice chat | Medium | High | Friends-only defaults, reporting, under-18 mode, moderation |
| Multiplayer rooms empty at launch | Medium | Medium | Instant bot fill; regional soft launch to concentrate players |
| Seasonal internet and income swings (harvest, migration) | Medium | Medium | Strong offline modes; festival events timed to home-coming seasons (Chhath, Diwali, Holi) |

### KPIs and targets

| KPI | Soft launch (Bihar/UP) | Month 12 after national launch |
|---|---|---|
| Day-1 / Day-7 / Day-30 retention | 35% / 12% / 5% | 40% / 15% / 7% |
| Average session length | 12 min | 15 min |
| Sessions per DAU per day | 2.5 | 3 |
| Invites sent per new player (first week) | 0.5 | 1.0 |
| Rewarded ads watched per DAU per day | 3 | 4 |
| Monthly payer rate | 0.5% | 1.5% |
| ARPDAU (ads + purchases) | ₹0.8 | ₹1.2 |
| Crash-free users | 99.5% | 99.7% |
| Share of players from rural / Tier-3 districts | 70% | 60% |
| Monthly active players | 50,000 | 10 lakh |

## Sources
- Lumikai State of India Interactive Media 2025 — Outlook Respawn coverage (gamers, market size, ARPPU, eCPM)
- Lumikai — report summary
- Sensor Tower India 2025 — GameDev Reports (genres, top downloads and revenue, Ludo King)
- Lumikai & Google 2024 — GameDev Reports (UPI usage, ad acceptance)
- Adgully — Games Bharat plays (KPMG: 60% non-urban gamers)
- Insigghts India — Tier-2/3 gaming (village connectivity, vernacular ARPU)
- Clear Cut — gaming as discovery in smaller cities (in-game ad sentiment)
- Kashmir Life — gaming and digital literacy (ASER 2024 smartphone access)
- ProductGrowth — UX for Tier-2/3 gamers
- Unity — Ludo King case study; Medium — Ludo Kings and their kingdoms
- Indian Vehicles Simulator 3D — Google Play
- Traditional games: Homegrown, Tayyari Jeet Ki, Baby Forest
- Abroad: SpeeQual Games — Indonesia 2026, Forbes Africa — Nigeria, Games Industry Africa — 2022 top games, Whot! — Wikipedia, Truco — Google Play
- Law: Drishti IAS, Trilegal, Cyril Amarchand Mangaldas, Gambling in India — Wikipedia

This document is a business plan, not legal advice; confirm the economy design with a gaming lawyer before launch.
