# Skribbl Clone

A complete, real-time multiplayer drawing and guessing game built with React, TypeScript, HTML5 Canvas, Node.js, Express, and Socket.IO.

**Live URL:** https://skribble-clone-gilt.vercel.app/  
**Backend API / Socket URL:** https://skribble-clone-fqcu.onrender.com

## Overview

Players create private or public rooms, configure game rules, take turns drawing secret words on a synchronized 800x600 logical canvas, and compete to guess words as fast as possible for bonus points. All room state, turn timers, word masking, hints, and scoring are authoritative on the server.

## Features

- **Room & Lobby System**
  - Create private rooms or join/browse public rooms.
  - 6-character collision-free room codes avoiding ambiguous characters (`0/O`, `1/I`) plus shareable `/room/:id` invite links.
  - Host-configurable settings (max players 2-20, rounds 2-10, draw time 15-240s, word count 1-5, hints 0-5, language `en/es/fr/de/hi`, category filter, private/public toggle, custom comma-separated words).
  - Three word modes: **Normal**, **Hidden** (placeholder only, no letter reveals), and **Combination** (paired words such as `Pizza Rocket`).
  - Ready states, spectator mode, host kick/ban, player votekick, and player reporting.
- **Real-Time HTML5 Canvas Drawing**
  - Pointer-event capture (`pointerdown` / `pointermove` / `pointerup`) for mouse, touch, and stylus with `touch-action: none`.
  - Normalized 800x600 logical coordinate space that stays aligned across any viewport size.
  - 16-color palette, 4 brush sizes, pen, eraser, flood-fill bucket, undo (`Ctrl+Z` / `Cmd+Z`), and clear canvas.
  - Batched stroke emission (~16ms) and full stroke history replay for late joiners and reconnects.
  - Last-round stroke replay modal.
- **Guessing, Hints & Scoring**
  - Case-, whitespace-, and punctuation-normalized matching (`utils/matchGuess.ts`).
  - Close-guess detection (Levenshtein edit distance 1 for words >= 5 letters) shown privately to the guesser only.
  - Anti-spoiler chat routing: players who have already guessed chat privately with other guessed players and the drawer; chat messages containing the exact word are handled as guesses.
  - Time-weighted guesser scoring with 1st/2nd place speed bonuses and proportional drawer scoring.
  - Evenly spaced hint reveals up to `length - 1` characters.
- **Resilience**
  - 30-second token-based reconnection grace window (`sessionStorage` + `localStorage`).
  - Automatic host migration, graceful drawer-disconnect turn termination, per-socket token-bucket rate limiting, and 60-second empty-room cleanup.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, HTML5 Canvas API, Socket.IO Client, CSS
- **Backend:** Node.js, Express, TypeScript, Socket.IO
- **Data:** Categorized JSON word banks (`server/src/data/words.json` in English + `server/src/data/words-locales.json` for Spanish, French, German, and Hindi/Hinglish across 7 categories)
- **Testing:** Vitest, `socket.io-client`

## Folder Structure

```text
skribbl-clone/
├── README.md
├── ARCHITECTURE.md
├── package.json
├── render.yaml
├── vercel.json
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vercel.json
│   ├── api/
│   │   └── index.js
│   └── src/
│       ├── index.ts
│       ├── config.ts
│       ├── types.ts
│       ├── data/
│       │   ├── words.json
│       │   └── words-locales.json
│       ├── models/
│       │   ├── Player.ts
│       │   ├── Room.ts
│       │   ├── Game.ts
│       │   └── RoomManager.ts
│       ├── handlers/
│       │   └── MessageHandler.ts
│       ├── services/
│       │   ├── WordService.ts
│       │   ├── ScoreService.ts
│       │   └── HintService.ts
│       ├── utils/
│       │   ├── matchGuess.ts
│       │   ├── rateLimiter.ts
│       │   ├── roomCode.ts
│       │   └── sanitize.ts
│       └── __tests__/
│           ├── matchGuess.test.ts
│           └── integration.test.ts
└── client/
    ├── package.json
    ├── vite.config.ts
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── socket.ts
        ├── types.ts
        ├── context/GameContext.tsx
        ├── styles/app.css
        ├── utils/
        │   ├── canvasRenderer.ts
        │   ├── session.ts
        │   └── sound.ts
        ├── pages/
        │   ├── Home.tsx
        │   ├── Lobby.tsx
        │   └── Game.tsx
        └── components/
            ├── Canvas.tsx
            ├── Toolbar.tsx
            ├── PlayerList.tsx
            ├── ChatBox.tsx
            ├── WordDisplay.tsx
            ├── WordChoiceModal.tsx
            ├── RoundEndOverlay.tsx
            ├── ReplayModal.tsx
            ├── Leaderboard.tsx
            └── SettingsForm.tsx
```

## Local Setup

1. Install all dependencies across root, server, and client:
   ```bash
   npm run install-all
   ```
2. Start both the Express/Socket.IO server (`http://localhost:3001`) and Vite dev client (`http://localhost:5173`):
   ```bash
   npm run dev
   ```
3. Open `http://localhost:5173` in two or more browser tabs to test multiplayer.
4. Run unit and Socket.IO integration tests:
   ```bash
   npm test
   ```
5. Build and run the production bundle locally:
   ```bash
   npm run build
   npm start
   ```

## Environment Variables

| Variable | Side | Default | Purpose |
|---|---|---|---|
| `PORT` | Server | `3001` | HTTP and WebSocket listening port |
| `NODE_ENV` | Server | `development` | Enables same-origin production mode when set to `production` |
| `CLIENT_ORIGIN` | Server | `http://localhost:5173` | Allowed CORS origin in development |
| `VITE_SERVER_URL` | Client | `http://localhost:3001` (dev) / same-origin (prod) | Explicit Socket.IO server URL override |

## How to Play

1. Enter a nickname and choose an avatar on the home screen.
2. Click **Create Private Room**, **Play Public**, or enter a 6-character code (or open a `/room/:id` link).
3. In the lobby, non-host players click **Ready Up** while the host adjusts rounds, draw time, hints, word mode, or custom words, then clicks **Start Game**.
4. Each turn, the drawer picks 1 word within 15 seconds and draws it while guessers submit answers in the chat box.
5. After everyone draws across all configured rounds, the podium and full leaderboard announce the winner.

## Deployment (Render & Vercel)

### Option A: Single Web Service on Render (Recommended Full-Stack)

This repository includes a single-service `render.yaml` blueprint where Express serves both the compiled React app (`client/dist`) and the Socket.IO server on the same origin and port:

1. Push this repository to GitHub/GitLab.
2. In Render, select **New + -> Blueprint** and point to the repository, or create a Web Service with:
   - **Runtime:** Node
   - **Build Command:** `npm --prefix client install && npm --prefix client run build && npm --prefix server install && npm --prefix server run build`
   - **Start Command:** `node server/dist/index.js`
   - **Health Check Path:** `/health`
   - **Env Vars:** `NODE_ENV=production`
3. Deploy and update the Live URL above with your Render service URL.

### Option B: Frontend on Vercel + WebSocket Backend on Render / Railway

Because Vercel hosts static frontends and serverless functions rather than persistent WebSocket servers, deploy the `client/` SPA on Vercel and point `VITE_SERVER_URL` to the backend hosted on Render (`render.yaml`) or Railway:

1. **Deploy the backend on Render** (using `render.yaml` or a Node Web Service) and note its public URL (for example `https://your-skribbl-clone.onrender.com`).
2. **Deploy the frontend on Vercel** using the included `vercel.json` (and `client/vercel.json` SPA rewrite):
   - Import the repository in Vercel.
   - Set environment variable **`VITE_SERVER_URL`** = `https://your-skribbl-clone.onrender.com`.
   - Vercel automatically runs `npm --prefix client install && npm --prefix client run build`, outputs `client/dist`, and rewrites `/room/:id` routes to `index.html`.
3. **Allow the Vercel origin on the backend**:
   - In Render's Environment settings for the backend service, set **`CLIENT_ORIGIN`** = `https://your-vercel-app.vercel.app` (supports comma-separated origins for multiple frontends).

### Option C: Server Backend Project on Vercel (`server/vercel.json`)

A backend-specific [server/vercel.json](server/vercel.json) and [server/api/index.js](server/api/index.js) are also included (with Fluid Compute enabled) if you deploy `server/` as a standalone Vercel project:

1. Create a Vercel project with **Root Directory** set to `server`.
2. Set `CLIENT_ORIGIN` on the backend project to your frontend Vercel URL.
3. On the frontend Vercel project, set `VITE_SERVER_URL` to the backend URL and `VITE_WS_ONLY=true` (Vercel WebSockets require WebSocket transport directly rather than HTTP long-polling).

> **Important limitation for Vercel backend:** Vercel Functions are ephemeral and do not share in-memory `RoomManager` state across instances or survive past the function max duration (`300s` on Hobby). Because this assignment stores all rooms and game state in server memory without Redis/database persistence, **Option A or Option B (Render/Railway)** is strongly recommended for real multiplayer gameplay.

### Platform Notes

- **WebSockets & In-Memory State:** Render and Railway run a single persistent Node.js process, keeping WebSockets and in-memory rooms alive across the entire game. While Vercel Functions with Fluid Compute support WebSockets, multi-instance routing and `300s` Hobby duration limits make an external store (such as Redis) necessary for reliable stateful multiplayer on Vercel.
- **Cold Start:** On Render's free tier, the service spins down after inactivity and may take 30-60 seconds to wake on the first request.

## Known Limitations

- All rooms, scores, and active stroke histories live in server memory; restarting the server clears active games.
- Single-node in-memory architecture (no Redis Socket.IO adapter for multi-instance horizontal scaling).
- Reconnection tokens preserve a slot for 30 seconds after socket disconnection; closing a tab permanently removes the player once that grace timer expires.
