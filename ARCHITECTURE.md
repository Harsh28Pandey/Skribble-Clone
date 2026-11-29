# Architecture

## 1. System Overview

The application uses an authoritative Node.js + Express + Socket.IO server backed by OOP domain models (`RoomManager`, `Room`, `Game`, `Player`) and pure service helpers (`WordService`, `ScoreService`, `HintService`). The React + TypeScript client maintains a single Socket.IO connection (`client/src/socket.ts`) and synchronizes state through `GameContext.tsx`, while routing high-frequency stroke events directly to the HTML5 Canvas 2D context to avoid React re-render overhead during live drawing.

## 2. Socket.IO Event Flow

```mermaid
sequenceDiagram
    participant Host as Host Client
    participant Server as MessageHandler / Room / Game
    participant Guesser as Guesser Client

    Host->>Server: create_room { hostName, settings, avatar }
    Server-->>Host: ack { ok, roomId, playerToken, gameState }

    Guesser->>Server: join_room { roomId, playerName, avatar }
    Server-->>Guesser: ack { ok, roomId, playerToken, gameState }
    Server-->>Host: player_joined + players_updated

    Guesser->>Server: toggle_ready
    Server-->>Host: players_updated
    Server-->>Guesser: players_updated

    Host->>Server: start_game
    Server-->>Host: round_start { drawerId, wordOptions, drawTime }
    Server-->>Guesser: round_start { drawerId, drawTime }

    Host->>Server: word_chosen { word }
    Server-->>Host: game_state { phase: drawing, word }
    Server-->>Guesser: game_state { phase: drawing, maskedWord }

    Host->>Server: draw_start / draw_move / draw_end
    Server-->>Guesser: draw_data

    Guesser->>Server: guess { text }
    Server-->>Host: guess_result + chat_message (correct)
    Server-->>Guesser: guess_result + hint_update (word)

    Server-->>Host: round_end { word, scores, turnPoints }
    Server-->>Guesser: round_end { word, scores, turnPoints }
```

## 3. Stroke Capture, Transport, and Rendering

```text
Pointer Event (clientX, clientY)
   │
   ▼  Normalize against canvas.getBoundingClientRect()
Logical Coordinate (0..800, 0..600)
   │
   ├─► Immediate local canvas draw (zero input lag)
   ├─► Batch draw_move points every ~16 ms
   │
   ▼  Socket.IO: draw_start / draw_move / draw_end
Server (Game.ts)
   ├─► Verify phase === 'drawing' && socket.id === currentDrawerId
   ├─► Clamp coordinates & append to activeStroke -> strokes[]
   ├─► socket.to(roomId).emit('draw_data', ...)
   └─► On draw_undo / canvas_clear: room.broadcast('canvas_state', { strokes })
```

- **Coordinate Independence:** The canvas logical resolution is fixed at `800 x 600` (`LOGICAL_WIDTH x LOGICAL_HEIGHT`). Regardless of desktop or mobile CSS display size, pointer positions are mapped via `(clientX - rect.left) * (800 / rect.width)` and `(clientY - rect.top) * (600 / rect.height)`.
- **Incremental vs Full Redraw:** Live `draw_data` events render segments incrementally via `moveTo` / `lineTo` with `lineCap = 'round'` and `lineJoin = 'round'`. Undo, clear, reconnect, and late-join events emit `canvas_state { strokes }`, which clears the canvas to white and replays `strokes[]` deterministically in order (including flood-fill actions).
- **Zero-Rerender Canvas Subscription:** `GameContext` holds `strokesRef` and notifies `Canvas.tsx` through an imperative subscriber (`subscribeCanvas`), keeping React state updates out of 60fps pointer motion.

## 4. Game State Machine, Turn Order, and Scoring

```mermaid
stateDiagram-v2
    [*] --> lobby
    lobby --> choosing_word: start_game (>=2 active & ready)
    choosing_word --> drawing: word_chosen or 15s auto-pick
    choosing_word --> round_end: drawer disconnects
    drawing --> round_end: timer === 0 or all guessers guessed or drawer disconnects
    round_end --> choosing_word: 5s delay -> next drawer / next round
    round_end --> game_over: last drawer of last round or <2 active players
    game_over --> lobby: back_to_lobby (host)
```

### Turn Order
1. At the start of each round, `Game.buildTurnOrder()` snapshots connected non-spectator player IDs.
2. Each turn advances `turnIndex`, skipping players who disconnected or became spectators.
3. Late joiners participate as guessers immediately (receiving `game_state` and `canvas_state`) and enter the drawing rotation on the next round.
4. When `turnIndex` reaches the end of `turnOrder`, `round` increments until `round > totalRounds`, transitioning to `game_over`.

### Scoring (`ScoreService`)
- **Guesser points:** `100 + round(400 * timeLeft / drawTime) + orderBonus`, where `orderBonus` is `+50` for 1st guesser and `+25` for 2nd guesser.
- **Drawer points:** `round(averageGuesserPoints * 0.5 * (correctGuessers / eligibleGuessers)) + allGuessedBonus` (`+50` when every eligible guesser solves the word), or `0` if nobody guesses or the drawer disconnects mid-turn.

## 5. Word Matching & Anti-Spoiler Logic

Handled in `server/src/utils/matchGuess.ts` and `Game.handleGuess`:
1. **Normalization (`normalizeGuessText`):** folds accents/diacritics (`volcán` -> `volcan`, `fußball` -> `fussball`), lowercases, trims, collapses repeated spaces, and strips leading/trailing punctuation (`"  Pizza   ROCKET!! "` -> `"pizza rocket"`).
2. **Exact Match:** normalized guess equals normalized target word -> awards points, marks `player.hasGuessed = true`, and emits `guess_result` + `chat_message` (`type: 'correct'`).
3. **Word Leak Prevention (`containsTargetWord`):** if an unguessed player sends the exact target word inside a longer chat sentence (bounded on word boundaries so `"caterpillar"` does not match `"cat"`), it is treated as a guess rather than echoed to chat. If the drawer or an already-guessed player types the target word, the message is blocked privately.
4. **Close Guess:** for words with `>= 5` normalized characters, a Levenshtein distance of `1` sends a private `chat_message` (`type: 'close'`) only to the guessing socket.
5. **Private Post-Guess Chat:** once `hasGuessed` is true, subsequent chat messages are delivered only to the drawer, spectators, and other players who have already guessed.

## 6. Deployment Architecture & Platform Constraints

- **Single-Origin Production Build:** `npm run build` compiles `client/dist` via Vite and `server/dist` via `tsc` (copying `words.json` and `words-locales.json` into `server/dist/data/`). In production (`NODE_ENV=production`), `server/src/index.ts` serves static assets from `client/dist` and routes unknown paths (such as `/room/ABC234`) to `index.html` for SPA deep-link refreshes.
- **Split Vercel Frontend + Render Backend:** Root `vercel.json` (and `client/vercel.json`) configures Vercel to build `client/dist` with SPA fallback rewrites, while `VITE_SERVER_URL` points Socket.IO to the Render WebSocket server and `CLIENT_ORIGIN` enables cross-origin Express + Socket.IO CORS in production.
- **Same-Origin Socket Connection:** In development, `client/src/socket.ts` connects to `VITE_SERVER_URL` (`http://localhost:3001`). In production, `io()` uses `VITE_SERVER_URL` if set (Vercel split mode), or attaches automatically to the same origin and port (`process.env.PORT`) when served by Express.
- **Platform Constraints:** Persistent WebSockets require a stateful long-running Node process (Render Web Service, Railway, Fly.io). Serverless platforms such as Vercel or Netlify Functions terminate requests after execution and cannot hold in-memory rooms or Socket.IO connections.

---

## Code Walkthrough (Interview Q&A)

**Q1: Why use fixed 800x600 logical coordinates instead of raw CSS pixel coordinates?**
A: Players join from laptops, tablets, and phones with different canvas display sizes. Mapping pointer positions from `getBoundingClientRect()` into a canonical `800x600` coordinate space guarantees strokes, erasers, and flood fills align identically on every screen.

**Q2: How do you prevent React re-renders from lagging during fast mouse/touch drawing?**
A: `GameContext` keeps the canonical `strokesRef` and notifies `Canvas.tsx` through a lightweight imperative subscription (`subscribeCanvas`) rather than React state. Incoming `draw_data` points paint directly onto the HTML5 2D context at 60fps while `draw_move` emissions are batched every ~16ms.

**Q3: How is the game kept cheat-proof and authoritative on the server?**
A: Clients never receive the target word unless they are the drawer (or have already guessed). `MessageHandler` and `Game` validate drawer identity, game phase, payload types, string lengths, and per-socket token-bucket rate limits before mutating state or broadcasting events.

**Q4: What happens if the drawer or host disconnects mid-turn?**
A: `MessageHandler.handleDisconnect` immediately reassigns host if needed, and `Game.handlePlayerDisconnect` ends the active turn immediately with `0` drawer points so the room never stalls. A 30-second token grace timer still allows accidental page refreshes to reclaim the player slot if they were a guesser or reconnect quickly.

**Q5: How does anti-spoiler chat work after someone guesses correctly?**
A: Both `guess` and `chat` events pass through `Game.handleGuess`. Unguessed players typing the word anywhere as a whole word trigger a guess rather than public chat, and once `hasGuessed` is true, their messages are routed exclusively to sockets belonging to the drawer, spectators, and other guessed players.

**Q6: Why keep all state in memory with `words.json` instead of a database?**
A: Ephemeral party rooms have short lifetimes and high-frequency transient updates (1-second timers, 60fps strokes). Keeping state inside `RoomManager` -> `Room` -> `Game` avoids database round-trip latency and simplifies single-service deployment; scaling beyond one server instance would simply add a Redis Socket.IO adapter and external room store.
