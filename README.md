<p align="center">
  <img src="docs/banner.svg" alt="Esm Famil Arcade — 8-Bit Jackbox-Style Family Word Game" width="100%" />
</p>

<p align="center">
  <a href="https://esm-famil-arcade.cloud.run">
    <img src="https://img.shields.io/badge/Play%20Live-esm--famil--arcade.cloud.run-f4b41b?style=for-the-badge&labelColor=0c1324" alt="Play Live" />
  </a>
  <a href="https://github.com/farzad-chatrsimab/esm-famil/actions/workflows/ci.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/farzad-chatrsimab/esm-famil/ci.yml?branch=main&style=for-the-badge&label=CI&labelColor=0c1324" alt="CI Status" />
  </a>
  <img src="https://img.shields.io/badge/React-19-2a9d8f?style=for-the-badge&labelColor=0c1324" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-2b59c3?style=for-the-badge&labelColor=0c1324" alt="TypeScript" />
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-e63946?style=for-the-badge&labelColor=0c1324" alt="MIT License" />
  </a>
</p>

<p align="center">
  <strong>Esm Famil Arcade</strong> brings the classic Persian categories party game to your living room as an 8-bit retro, Jackbox-style multiplayer show.<br />
  Put the game stage on a TV or laptop, scan the QR code on your phones, race the clock in <strong>English, Bilingual, or Persian</strong> letter decks, slam <strong>STOP!</strong>, and settle wild answers in live <strong>Family Court</strong>.
</p>

---

## Highlights

- **Jackbox-Style TV Stage + Phone Controllers** — Host creates a 4-letter room with a scannable QR code on the big screen while up to 12 players join from their phones with zero app install.
- **Zero-Login Guest Play** — Jump straight into a room via Firebase Anonymous Auth, or optionally sign in with Google to keep track of active hosted rooms.
- **Multilingual Word Support (Clean English UI)** — Choose **English (`A–Z`)**, **Bilingual (`A–Z + Persian`)**, or **Persian (`Alef–Ye`)** letter decks. Players can type answers and nicknames in any script (`dir="auto"`), with automatic Persian/Arabic/Latin normalization (`ی/ي`, `ک/ك`, `آ/أ/إ/ا`, diacritic stripping).
- **15-Second `STOP!` Buzzer** — Unlocks for every player 15 seconds after a round begins (server-timestamp verified, regardless of how many blanks are filled), triggering a dramatic 5-second red-alert warning for everyone else.
- **Interactive Category Review & Live Family Court** — Review answers category by category on the TV. Any player can tap **OBJECTION!** to put a questionable word on trial, or **SAME WORD** to link bilingual/synonym matches (e.g. `Apple` and `سیب`) via live phone jury voting.
- **Dynamic 8-Bit Arcade Visuals & Chiptune Audio** — Handcrafted 12×12 animated pixel avatars and category icons, chasing marquee bulbs, 3-window mechanical Letter Roulette, pixel confetti & podium fireworks, toggleable CRT scanlines, and a zero-asset Web Audio API chiptune SFX synthesizer.
- **One-Click Storage Wipe** — End-of-game cleanup deletes all room subcollections (`votes`, `challenges`, `answers`, `players`) and the parent room document to keep Firestore storage footprint tiny.

---

## How to Play

1. **Host on TV / Laptop** — Open [esm-famil-arcade.cloud.run](https://esm-famil-arcade.cloud.run), pick a letter deck (`English`, `Bilingual`, or `Persian`), round count, timer duration, and categories (classic presets + custom categories), then click **CREATE TV ROOM**.
2. **Join on Phones** — Players scan the TV QR code (or enter the 4-letter code), pick a nickname and an 8-bit avatar, and hop into the live lobby.
3. **Spin & Write** — The TV spins the mechanical Letter Roulette. Once locked, everyone races to fill in words starting with that letter on their phones. Answers stay hidden from other players until review.
4. **Slam `STOP!`** — After 15 seconds, the **STOP!** buzzer arms on every controller. The first player to slam it gives everyone else 5 final seconds before pencils go down.
5. **Review & Family Court** — Step through each category on the TV. Automatic scoring flags exact duplicates and wrong starting letters, while players can summon **Family Court** on their phones to vote **COUNTS!** or **NOPE!**, or link matching words across languages.
6. **Crown the Champion** — Watch the animated scoreboard count up after every round and celebrate the winner on the 3-tier pixel fireworks podium.

---

## Scoring System

Each category is scored independently per round using the classic `15 / 10 / 5 / 0` Esm Famil rules:

| Points | Outcome | Rule |
| :---: | :--- | :--- |
| **+15** | **Sole Answer** | You are the **only** player in the room with a valid answer in that category. |
| **+10** | **Unique** | Your answer is valid and no other player wrote the same word. |
| **+5** | **Duplicate / Match** | Two or more players wrote the same normalized word, or linked words via **Same Word** vote/override. |
| **0** | **Blank / Out** | Empty field, wrong starting letter, or rejected by **Family Court** / host override. |

Duplicate grouping uses a Union-Find solver ([`evaluateCategory`](src/lib/scoring.ts)) that combines exact normalized matches with manually or democratically linked pairs so transitive matches (A ≡ B and B ≡ C) resolve cleanly.

---

## Game Lifecycle & Architecture

```mermaid
stateDiagram-v2
    [*] --> LOBBY : Host creates 4-letter room
    LOBBY --> SPINNING : Host starts match
    SPINNING --> PLAYING : Letter locked + server timestamp
    PLAYING --> STOP_COUNTDOWN : Player slams STOP! (after 15s)
    PLAYING --> REVIEW : Round timer expires
    STOP_COUNTDOWN --> REVIEW : 5s alarm finishes
    REVIEW --> FAMILY_COURT : OBJECTION! or SAME WORD raised
    FAMILY_COURT --> REVIEW : Jury votes / 15s timer / Host gavel
    REVIEW --> SCOREBOARD : Commit round scores
    SCOREBOARD --> SPINNING : Next round
    SCOREBOARD --> PODIUM : Final round complete
    PODIUM --> SPINNING : Play new match (resets data)
    PODIUM --> [*] : End game & wipe all room docs
```

### Firestore Data Model

All realtime sync runs through Cloud Firestore (`onSnapshot` listeners) with strict declarative security rules ([`firestore.rules`](firestore.rules) & [`firebase-blueprint.json`](firebase-blueprint.json)):

- `rooms/{roomCode}` — Room phase, immutable game settings, current letter, `roundServerStartedAt`, review overrides/links, and scores.
- `rooms/{roomCode}/players/{playerUid}` — Seat roster, avatar, nickname, and server-verified `stopPressedRound` + `stopPressedRoundStartedAt`.
- `rooms/{roomCode}/answers/{roundIndex}_{playerUid}` — Private player answer sheets; **anti-peek rules** block other players from reading sheets until `REVIEW`.
- `rooms/{roomCode}/challenges/{challengeId}` — Deterministic per-player `objection` and `same_word` Family Court dockets.
- `rooms/{roomCode}/votes/{challengeId}_{playerUid}` — Single-vote-per-player courtroom ballots (targets cannot vote on their own objection).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 6, Vanilla CSS (custom 8-bit design system) |
| **Realtime Backend & Auth** | Firebase SDK v11 (Cloud Firestore + Anonymous & Google Auth) |
| **Audio & Visuals** | Web Audio API 8-bit chiptune synth, handcrafted SVG pixel sprites, `qrcode.react` |
| **Production Server** | Express 5 static SPA server (`server.js`) with `/healthz` endpoint |
| **Hosting & Security** | Google Cloud Run, Firestore Security Rules linted via `@firebase/eslint-plugin-security-rules` |

---

## Project Structure

```text
esm-famil/
├── .github/                  # CI workflow and issue/PR templates
├── docs/
│   └── banner.svg            # 8-bit pixel-art repository banner
├── public/
│   └── favicon.svg           # Pixel arcade cartridge favicon
├── src/
│   ├── components/
│   │   ├── ArcadeFX.tsx      # Sky backdrop, chase bulbs, confetti, fireworks, gavel, odometer
│   │   ├── AuthBanner.tsx    # Top arcade HUD, SFX/CRT toggles, guest & Google auth bar
│   │   ├── HomeView.tsx      # Hero marquee, interactive mascots, Join & Host setup cards
│   │   ├── HostView.tsx      # TV Stage (Lobby, Roulette, Arena, Review, Court, Scoreboard, Podium)
│   │   ├── PixelAvatar.tsx   # Animated 12x12 pixel avatars & 14 category pixel icons
│   │   └── PlayerView.tsx    # Mobile Phone Controller (Answer sheet, STOP! dock, Court ballot)
│   ├── lib/
│   │   ├── firebase.ts       # Firebase initialization, Guest & Google auth helpers
│   │   ├── letters.ts        # English, Bilingual, and Persian letter decks, presets, avatars
│   │   ├── roomService.ts    # Firestore CRUD, realtime listeners, full room data wipe
│   │   ├── scoring.ts        # Multilingual normalizer, Union-Find matcher, 15/10/5/0 scorer
│   │   └── sfx.ts            # Web Audio API 8-bit sound synthesizer
│   ├── types/game.ts         # Shared TypeScript domain interfaces
│   ├── App.tsx               # Client router & auth lifecycle
│   ├── index.css             # Complete 8-bit arcade cabinet styles & keyframe animations
│   └── main.tsx              # React entrypoint
├── firebase-blueprint.json   # Firestore schema specification
├── firestore.rules           # Production Firestore security rules
├── server.js                 # Express 5 production server
└── package.json
```

---

## Local Development

### Prerequisites

- **Node.js 22+** and **Bun 1.2+** (or `npm`)
- A Firebase project with **Cloud Firestore** and **Anonymous Authentication** enabled (optional: **Google Authentication**)

### Setup & Run

```bash
# 1. Clone the repository
git clone https://github.com/farzad-chatrsimab/esm-famil.git
cd esm-famil

# 2. Install dependencies
bun install
# or: npm install

# 3. Start the Vite development server
bun run dev
# or: npm run dev
```

Open `http://localhost:5173` in one window to host the TV Stage, and click **+ OPEN PHONE CONTROLLER TAB** inside the lobby to test multiplayer locally in a second tab (or open a private window to simulate a second guest player).

### Available Scripts

| Command | Description |
| :--- | :--- |
| `bun run dev` | Start local Vite dev server with hot reload |
| `bun run build` | Type-check (`tsc --noEmit`) and build production bundle to `dist/` |
| `bun run start` | Serve the production `dist/` bundle via Express (`server.js` on `$PORT` or `8080`) |
| `bun run typecheck` | Run TypeScript compiler checks without emitting files |
| `bun run lint:rules` | Lint `firestore.rules` with `@firebase/eslint-plugin-security-rules` |

### Deploying to Your Own Firebase Project

1. Replace the client configuration in `firebase-applet-config.json` and project alias in `.firebaserc` with your Firebase project values.
2. Enable **Anonymous** sign-in (and optionally **Google** sign-in) in the Firebase Console under **Authentication → Sign-in method**.
3. Deploy `firestore.rules` to your Firestore database and add your hosting domain under **Authentication → Settings → Authorized domains**.
4. Build and run with `bun run build && bun run start`.

---

## Contributing

Contributions, new pixel avatars, sound packs, and category ideas are always welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

## License

Released under the [MIT License](LICENSE).
