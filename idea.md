# 💡 Ideas & TODOs — CC-Games

A collection of improvement ideas, planned features, and technical debt items for the CC-Games project. Items marked **[TODO]** are confirmed tasks; items marked **[IDEA]** are proposals for discussion.

---

## 💰 Project Constraint — Free-Tier Only (零成本原则)

A core principle of this project is that **everything runs for free**. The entire tech stack was chosen specifically because every service offers a generous free tier:

| Service                | Free Tier                                                | What We Use It For                      |
| ---------------------- | -------------------------------------------------------- | --------------------------------------- |
| **Vercel** (Hobby)     | Unlimited static, 100 GB bandwidth, serverless functions | Hosting the Next.js app, API routes     |
| **MongoDB Atlas** (M0) | 512 MB storage, shared cluster                           | User profiles, game rooms, online state |
| **Google OAuth**       | Free forever                                             | Sign-in (no need to manage passwords)   |
| **GitHub**             | Free repos, Actions (2,000 min/mo)                       | Source control, CI/CD                   |

Any new feature or service **must not introduce a paid dependency**. If a feature requires a paid service (e.g. managed WebSocket providers, hosted AI endpoints, email services), it should either:

1. Be implemented client-side (browser-only, no server cost), or
2. Use a service that has a free tier sufficient for our scale, or
3. Be marked as "deferred until budget available"

This constraint directly influences decisions like AI (must be client-side WASM, not server-side compute) and real-time sync (polling is free; managed WebSocket services may have free tiers but need evaluation).

---

## 🎯 Confirmed TODOs

### TODO 1 — Piece Orientation Flip for Face-to-Face Play (对面翻转棋子)

**Status:** TODO  
**Priority:** High  
**Affects:** Chess, Xiangqi, Shogi, Jungle, Junqi, Fanorona, Chinese Checkers

The current **Rotate** button (🔄) rotates the entire board 180°, but it does **not** flip the orientation of individual pieces. This means when two people sit face-to-face sharing one screen, the opponent's pieces appear upside-down to them.

**What's needed:**

- Add a new button (e.g. 🔃 "Flip Pieces" / "翻转棋子") **separate from** the existing Rotate button
- When enabled, **my pieces** face toward me (bottom of screen) and **opponent's pieces** face toward the opponent (top of screen) — each player's text/symbols are right-side-up from their seated position
- This is most relevant for games with directional piece text:
  - **Xiangqi** — Chinese characters on pieces (帥/將, 車, 馬, etc.) should face their owner
  - **Shogi** — Japanese piece kanji (王, 飛, 角, etc.) point toward the player who owns them; Shogi already has a natural "pointing" direction built into the pentagonal piece shape
  - **Junqi** — Military rank text should face the owning player
  - **Chess** — Less critical (symbols are symmetric), but could still apply to text-based piece labels
- The flip should apply per-piece based on ownership (first player vs second player), not as a global transform
- Should work in combination with the existing board rotation (rotate board + flip pieces = full face-to-face support)
- Consider making this a toggle: "Face-to-Face Mode" (面对面模式) that enables both rotation and piece flipping together

**Implementation notes:**

- For SVG-rendered boards: apply `transform="rotate(180, cx, cy)"` to opponent piece text/group elements
- For CSS-grid boards (Chess): use `transform: rotate(180deg)` on opponent piece cells
- Need a new state variable `faceToFaceMode` or `flipOpponentPieces` in each game component
- Add translation keys: `flipPieces` / `faceToFace` in both EN and ZH

---

### TODO 2 — User Profile System (用户中心)

**Status:** TODO  
**Priority:** High  
**Affects:** Navigation, Online Play, MongoDB schema, new pages

Currently, the system stores minimal user data (email, name, avatar, last login) in MongoDB via the NextAuth sign-in callback. This should be expanded into a full user profile system.

**What's needed:**

- **Profile page** (`/profile` or `/user/[id]`)
  - Display name, avatar (from Google), email
  - Editable username / display name (unique, separate from Google name)
  - User ID (auto-generated, short, shareable — e.g. `#A3K9`)
  - Join date, last active
  - Preferred language and theme (persisted to DB, not just localStorage)

- **Friend system**
  - Add friend by user ID or from recent opponents
  - Friend list with online/offline status
  - Quick "Invite to game" from friend list — auto-creates a room and sends an invite
  - Friend request accept/reject flow
  - MongoDB collections: `friends` (userId, friendId, status, createdAt)

- **Game history & statistics**
  - Record of all completed online games (opponent, game type, result, date, number of moves)
  - Win/loss/draw record per game type
  - Total games played, favourite game
  - MongoDB collection: `game_history` (players, gameType, result, moves, startedAt, finishedAt)
  - View past game summaries on profile page

- **Preferences & settings**
  - Default side preference per game (先手 / 后手 / 随机)
  - Default board orientation
  - Sound on/off (when sound is added)
  - Notification preferences
  - Persist theme + locale to user profile (sync across devices)

- **Navigation integration**
  - Replace the current small avatar in the nav with a clickable profile dropdown
  - Show username + avatar
  - Links to: Profile, Friends, Game History, Settings, Sign Out

**MongoDB schema additions:**

```
users (expand existing):
  + username: string (unique)
  + odisplayId: string (unique short ID)
  + friends: string[] (user IDs)
  + preferences: { theme, locale, defaultSide, ... }
  + stats: { totalGames, wins, losses, draws }

friends:
  userId, friendId, status ('pending'|'accepted'), createdAt

game_history:
  roomId, gameType, players[], winner, result, moveCount, startedAt, finishedAt
```

---

### TODO 3 — Capture & Threat Hints (吃子提示 / 危险提示)

**Status:** TODO  
**Priority:** High  
**Affects:** All 10 board games — not limited to Xiangqi  
**Inspired by:** JJ Xiangqi (JJ象棋), but applies universally

Add visual hints to **every game** that highlight which pieces can capture and which are in danger, making the board easier to read — especially helpful for beginners and casual players. Although the idea originated from Xiangqi, every game with captures (and even non-capture games like Go/Gomoku with threat concepts) should implement this.

**What's needed:**

- **Capturable opponent pieces (green highlight)** — When it is my turn, any opponent piece that one of my pieces can currently capture should be highlighted with a **green indicator** (green border, green dot, or green glow). This tells me "you can eat this piece right now."
- **Threatened own pieces (red pulsing ring)** — Any of my pieces that an opponent piece could capture on their next turn should be highlighted with a **red growing/pulsing circle** around it. This tells me "this piece is in danger."
- **Toggle on/off** — This is a hint/assist feature, not mandatory. Add a toggle button (e.g. 💡 "Hints" / "提示") in GameControls or as a floating button to enable/disable it. Default can be off.

**Online mode — perspective-based hints (each player sees their own view):**

- In online mode, each player has their own screen, so hints are calculated **from that player's perspective**:
  - **My screen:** opponent pieces I can capture → **green**; my pieces that are in danger → **red**
  - **Opponent's screen:** my pieces they can capture → **green** (for them); their pieces that are in danger → **red** (for them)
- In other words, the same piece appears **green on one player's screen and red on the other's**. What I see as a green target, my opponent sees as a red threat on their own piece — and vice versa.
- This is natural since each player only sees their own board view via the `useOnlineGame` context — hints are computed from `myRole`'s perspective.

**Local face-to-face mode — current player's turn only:**

- In local (offline) mode, two players share the same physical screen and board. Showing hints for **both** players simultaneously would leak information and clutter the board.
- Therefore, hints should only display for the **player whose turn it currently is**:
  - On my turn: show green on pieces I can eat, red on my pieces that are in danger
  - When the turn switches to the other player: the hints recalculate and show from **their** perspective instead
- This keeps it fair — you only see your own tactical situation during your own turn.

- **Per-game implementation (all 10 games):**
  - **Xiangqi** — Most natural fit; JJ Xiangqi already does this. Check all opponent pieces against my legal captures; check all my pieces against opponent's legal captures.
  - **Chess** — Highlight capturable pieces green; threatened pieces red. Already computes legal moves and attack maps.
  - **Shogi** — Same logic, but also consider drop moves (a piece in hand that could capture on drop).
  - **Jungle** — Rank-based capture rules make it extra helpful to see what can eat what.
  - **Junqi** — Rank comparison logic applies.
  - **Go** — Could highlight groups in atari (one liberty left = about to be captured) with a red ring.
  - **Gomoku** — Less relevant (no captures), but could highlight "four in a row" threats.
  - **Morris** — Highlight pieces that would complete a mill if moved (green); pieces in a mill that could be removed (red).
  - **Chinese Checkers** — No captures, so skip or repurpose for "best hop" hints.
  - **Fanorona** — Highlight pieces that can perform approach/withdrawal captures (green); pieces that are exposed to capture (red).

**Visual design:**

- Green: subtle green border or green circle behind the piece (not too bright — should complement, not distract)
- Red: animated pulsing/growing red ring around the piece (CSS `@keyframes` with `box-shadow` or SVG `<circle>` with animated radius/opacity)
- Both should be clearly distinguishable from the piece selection highlight (which is typically blue/yellow)

**Implementation notes:**

- Each game already computes legal moves. Add a utility function `getThreats(board, player)` that returns:
  - `capturablePieces: Position[]` — opponent pieces I can capture this turn
  - `threatenedPieces: Position[]` — my pieces the opponent can capture next turn
- For threatened pieces: temporarily compute opponent's legal moves (as if it were their turn) and collect all my pieces that appear as capture targets
- **Online mode:** call `getThreats(board, myRole)` — always compute from `myRole`'s perspective. Each client naturally sees their own hints.
- **Local mode:** call `getThreats(board, currentTurnPlayer)` — recompute every time the turn switches. Only the active player's hints are shown.
- Store hints toggle state in a `showHints` state variable (or in user preferences once TODO 2 is done)
- Add translation keys: `hints` / `showHints` / `hideHints` in both EN and ZH
- CSS animations for the red pulse: `animation: threat-pulse 1.5s ease-in-out infinite`

---

## 🚀 Feature Ideas

### IDEA 3 — WebSocket Real-Time Sync (替代轮询)

**Priority:** High  
**Category:** Performance / UX

The current online sync uses HTTP polling every 1.5 seconds. This introduces noticeable latency and unnecessary server load. Upgrading to WebSocket (or Server-Sent Events) would provide:

- Instant move delivery (< 50ms vs 0–1500ms)
- Lower server load (no empty polls)
- Foundation for live features: typing indicators, live spectators, chat
- Options: Socket.io, Vercel's native WebSocket support, or Ably/Pusher as managed service
- If staying on Vercel (serverless), consider Ably, Pusher, or Supabase Realtime as the transport layer since Vercel doesn't natively support long-lived WebSocket connections in serverless functions

---

### IDEA 4 — AI Opponent (单人模式 / 人机对战)

**Priority:** Medium  
**Category:** Gameplay

All 10 games currently require two human players. Adding AI opponents would make the app usable for solo players:

- **Easy AI** — Random legal moves (good for beginners / testing)
- **Medium AI** — Simple heuristic evaluation (material count, position)
- **Hard AI** — Minimax with alpha-beta pruning (suitable for Chess, Xiangqi, Shogi, Gomoku, Morris, Jungle, Fanorona)
- **Go** — Would need Monte Carlo Tree Search (MCTS) due to the enormous branching factor
- Consider Web Workers to run AI computation off the main thread
- Could integrate with external engines (Stockfish WASM for Chess, Fairy-Stockfish for Xiangqi/Shogi)
- UI: Add a "Play vs AI" button on each game page with difficulty selector

**⚠️ Vercel Hosting Feasibility Concern:**

The app is deployed on **Vercel**, which runs on a **serverless** architecture. This creates several constraints for AI:

| Constraint                            | Vercel Limit                         | Impact                                                                       |
| ------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------- |
| Function execution timeout            | 10s (Hobby) / 60s (Pro)              | Minimax on complex games (Chess deep search, Go MCTS) can easily exceed this |
| No persistent processes               | Functions cold-start on each request | Cannot keep an engine process running between moves                          |
| No WebSocket / long-lived connections | Serverless = request-response only   | Cannot stream AI "thinking" progress                                         |
| CPU-bound work blocks the function    | Single-threaded Node.js runtime      | Deep tree search would max out the function and time out                     |
| Memory limit                          | 1024 MB (default)                    | Large search trees (Go 19×19) could hit memory limits                        |

**Recommended approach — Client-Side AI Only:**

Since Vercel serverless is not suited for heavy computation, the AI should run **entirely in the browser**:

1. **Easy + Medium AI** — Pure JavaScript, runs in the main thread or a Web Worker. Lightweight heuristic evaluation + shallow search (depth 2–3). This is fully feasible on Vercel since no server computation is needed.
2. **Hard AI (Chess/Xiangqi/Shogi)** — Use **Stockfish WASM** or **Fairy-Stockfish WASM** compiled to WebAssembly, running inside a Web Worker in the user's browser. The WASM binary (~2–5 MB) is served as a static asset from Vercel — no server CPU is used at all. This is the approach used by Lichess.
3. **Hard AI (Go)** — **KataGo WASM** or a lightweight JS MCTS. Go AI is extremely resource-heavy; even client-side, a strong AI on 19×19 is impractical. Limit to 9×9 board for AI play, or accept a weaker AI.
4. **Simple games (Gomoku, Morris, Jungle, Fanorona)** — Minimax with alpha-beta in JS is fast enough for these games (smaller board, fewer branches). Runs fine in a Web Worker.

**Conclusion:** AI is feasible on Vercel **and remains completely free** as long as all computation happens **client-side** (browser Web Workers + WASM). No server-side AI endpoints should be created. The Vercel server only serves the static WASM files and the game pages — zero AI computation on the backend, zero additional cost. This aligns with the project's [free-tier only principle](#-project-constraint--free-tier-only-零成本原则).

**Cost breakdown for AI feature:**

- Stockfish/Fairy-Stockfish WASM binary (~2–5 MB): served as a static file from Vercel → **free** (within bandwidth limit)
- Web Worker execution: runs on the user's device → **free** (no server CPU)
- No external API calls, no GPU, no paid AI service → **$0/month**

---

### IDEA 5 — Game Clock / Timer (计时器)

**Priority:** Medium  
**Category:** Gameplay

Competitive play benefits from time controls:

- Per-player countdown timer (e.g. 10 min, 15 min, 30 min)
- Increment / Fischer timing (e.g. +5 sec per move)
- Byoyomi timing for Go and Shogi (traditional Japanese time control)
- Timer display alongside the player name / turn indicator
- Auto-loss on timeout (online mode)
- Optional — can be toggled on/off when creating a room
- Timer should sync server-side in online mode to prevent client-side tampering

---

### IDEA 6 — Sound Effects (音效)

**Priority:** Medium  
**Category:** UX / Polish

The app is currently completely silent. Adding audio feedback improves the feel:

- Move sound (piece placement click, sliding sound)
- Capture sound (slightly more impactful)
- Check / checkmate alert
- Game start / game over chime
- Turn notification beep (online mode — "your turn")
- UI click sounds (button presses, undo/redo)
- Use the Web Audio API or `<audio>` elements with preloaded short clips
- Respect a global mute toggle (persisted in user preferences)
- Different sound themes per game would add character

---

### IDEA 7 — Move Animations (走棋动画)

**Priority:** Medium  
**Category:** UX / Polish

Currently, pieces teleport instantly to new positions. Smooth animations would make the experience more polished:

- Piece slides from origin to destination (CSS `transition` or `framer-motion`)
- Captured piece fades out or flies off-board
- Promotion: piece morphs with a glow effect
- Shogi piece drop: falls from above with a subtle bounce
- Go stone placement: slight scale-up on place
- Online mode: animate the opponent's incoming move so it's visually clear what changed
- Keep animations short (150–250ms) to not slow down fast players
- Option to disable animations in settings

---

### IDEA 8 — Spectator Mode (观战模式)

**Priority:** Medium  
**Category:** Online

Allow third parties to watch an ongoing online game:

- Shareable spectator link (e.g. `/play/[roomId]?spectate=true`)
- Read-only view — spectators see the board but cannot make moves
- Show number of spectators to players
- Spectator chat sidebar (optional)
- Delay spectator view by N moves to prevent cheating (optional, for competitive)
- Useful for tournaments, teaching, or just watching friends play

---

### IDEA 9 — In-Game Chat (游戏内聊天)

**Priority:** Low  
**Category:** Social / Online

Add a simple chat panel for players in the same room:

- Text messages between the two players during a game
- Message history stored with the room in MongoDB
- Basic emoji picker
- Chat bubble overlay or side panel
- Predefined quick messages ("Good move!", "Thinking...", "GG") for fast communication
- Mute/report functionality for safety
- Only available in online mode

---

### IDEA 10 — ELO / Rating System (等级分)

**Priority:** Low  
**Category:** Competitive / Online

Track player skill with a rating system:

- Separate ELO rating per game type
- Update ratings after each completed online game
- Display rating on profile and in-game
- Leaderboards per game (top 50 players)
- Rating-based matchmaking (future — if random matchmaking is added)
- Consider Glicko-2 algorithm for more accurate ratings with fewer games
- Badges / ranks (e.g. Beginner, Intermediate, Advanced, Master) based on rating thresholds

---

### IDEA 11 — Game Replay & Export (棋谱回放 / 导出)

**Priority:** Low  
**Category:** Analysis / Utility

Allow users to review and share completed games:

- After a game ends (online), store the full move sequence
- Replay viewer: step through moves forward/backward with the board updating
- Export formats:
  - **Chess**: PGN (Portable Game Notation)
  - **Go**: SGF (Smart Game Format)
  - **General**: JSON move list (for all games)
- Share link to a specific game replay
- Integrate with the existing tree-based history — could replay the actual game tree including variations
- Could become a teaching tool (annotate moves with comments)

---

### IDEA 12 — Progressive Web App / Mobile Optimization (PWA)

**Priority:** Medium  
**Category:** Platform / Distribution

Make the app installable on phones and tablets:

- Add `manifest.json` with app name, icons, theme color
- Service worker for offline caching (offline games should work without internet)
- "Add to Home Screen" prompt on mobile browsers
- Touch gesture improvements:
  - Long-press to preview legal moves
  - Swipe to undo/redo
  - Pinch-to-zoom on large boards (Go 19×19)
- Notification API for "your turn" push notifications in online mode
- Ensure all boards are fully touch-friendly (already responsive, but test edge cases)

---

### IDEA 13 — Rematch & Room Persistence (再来一局 / 断线重连)

**Priority:** High  
**Category:** Online / UX

Improve the online game lifecycle:

- **Rematch button** — After a game ends, both players can agree to rematch (swap sides, same room)
- **Reconnection** — If a player refreshes or loses connection, they should be able to rejoin their room automatically (detect via session + roomId cookie or URL)
- **Room status indicators** — Show when opponent disconnects ("Opponent disconnected, waiting for reconnection...")
- **Resign / Draw offer** — Buttons to resign or propose a draw
- **Game result recording** — When a game ends, update the room status to `finished` and record the result
- Currently rooms expire after 24h, but an active game should not expire mid-game — extend TTL on each move

---

### IDEA 14 — More Language Support (多语言扩展)

**Priority:** Low  
**Category:** i18n

Currently supports English and Chinese Simplified. Could expand to:

- Chinese Traditional (繁體中文) — important for HK/TW users
- Japanese (日本語) — relevant for Shogi players
- Korean (한국어) — relevant for Go (Baduk) players
- Vietnamese, Thai, Malay — large board game cultures
- Use the existing i18n architecture (add new locale objects in `translations.ts`)
- Auto-detect browser language on first visit
- Consider using `next-intl` or `i18next` if translation files grow too large

---

### IDEA 15 — Accessibility Improvements (无障碍优化)

**Priority:** Medium  
**Category:** Accessibility / UX

Make the app usable for screen reader users and keyboard-only users:

- Full keyboard navigation for all boards (arrow keys to move focus, Enter to select/place)
- ARIA labels on all board cells, pieces, and controls
- Screen reader announcements for moves, captures, check, game over
- High-contrast mode (beyond current light/dark — specifically designed for visual impairments)
- Reduce motion option (disable animations for users who prefer reduced motion)
- Focus indicators on all interactive elements
- Ensure all color-coded information also has shape/text alternatives

---

### IDEA 16 — Tournament System (锦标赛)

**Priority:** Low  
**Category:** Competitive / Online

Organize structured competitions:

- Create a tournament (bracket or round-robin) for a specific game
- Invite players by user ID or share a tournament link
- Auto-pair matches, track results, advance winners
- Tournament lobby with bracket visualization
- Time controls mandatory in tournament mode
- Tournament history and results archived
- Could start simple (manual brackets) and evolve to automated Swiss/elimination formats

---

### IDEA 17 — Home Page Redesign — Game Previews & Stats

**Priority:** Low  
**Category:** UX / Polish

The current home page shows a grid of game cards. Could be enhanced with:

- Animated board previews (mini-board showing a famous game position)
- "Recently played" section (based on localStorage or user profile)
- "Play online" quick-start button per game
- Daily puzzle / challenge (Chess puzzle, Gomoku opening quiz, etc.)
- Global stats ticker ("1,234 games played today")
- Featured game of the week

---

### IDEA 18 — Notification System (通知系统)

**Priority:** Medium  
**Category:** Online / UX

Keep players informed without keeping the tab focused:

- Browser push notifications ("It's your turn in Room ABC123!")
- In-app notification bell (friend requests, game invites, turn alerts)
- Email notifications (optional — weekly summary of games played)
- Sound alert when tab is in background and it becomes your turn
- Badge count on browser tab title (e.g. "(1) CC-Games" when it's your turn)
- Requires Notification API permission + service worker for push

---

## 🔧 Technical Improvements

### TECH 1 — Database Indexing & Schema Validation

- Add MongoDB indexes on frequently queried fields: `rooms.roomId`, `rooms.status`, `users.email`, `rooms.expiresAt` (TTL)
- Add JSON Schema validation on MongoDB collections to enforce data integrity
- Consider adding `updatedAt` timestamps to all documents

### TECH 2 — Error Handling & Loading States

- Unified error boundary component for game pages
- Skeleton loading states for game boards while JS loads
- Toast notification component for transient errors (e.g. "Failed to send move, retrying...")
- Retry logic for failed API calls (especially move sending)
- Offline detection — show banner when internet is lost

### TECH 3 — Testing

- Unit tests for all 10 game logic files (`lib/games/*.ts`) — move validation, win detection, edge cases
- Component tests for game UIs — piece rendering, click handling, state updates
- Integration tests for online play API routes
- End-to-end tests with Playwright — full game flow from home → game → checkmate
- Currently there are zero tests in the project

### TECH 4 — Performance Optimization

- Lazy-load game components (each game page is already a separate route, but the game logic files could be code-split)
- Memoize expensive board computations (legal move generation, threat detection)
- Virtual scrolling for long move history lists
- Image/asset optimization (currently no images, but if game piece graphics are added)
- Lighthouse audit and fix any performance issues

### TECH 5 — Security Hardening

- Rate limiting on API routes (prevent move spam, room creation abuse)
- Validate game state server-side (currently the server trusts whatever game state the client sends — a cheater could send an illegal board position)
- CSRF protection on API routes
- Input sanitization on room join codes, user inputs
- Consider adding API authentication middleware (verify session on all `/api/rooms/*` routes)

### TECH 6 — CI/CD Pipeline

- GitHub Actions workflow: lint → type-check → test → build → deploy
- Automated deployment to Vercel on `main` branch push
- Preview deployments for pull requests
- Dependabot for dependency updates

---

## 📊 Priority Summary

| Priority  | Items                                                                                                                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🔴 High   | TODO 1 (Piece Flip), TODO 2 (User Profile), TODO 3 (Capture/Threat Hints), IDEA 3 (WebSocket), IDEA 13 (Rematch/Reconnect)                                                                               |
| 🟡 Medium | IDEA 4 (AI), IDEA 5 (Timer), IDEA 6 (Sound), IDEA 7 (Animations), IDEA 12 (PWA), IDEA 15 (Accessibility), IDEA 18 (Notifications), TECH 2 (Error Handling), TECH 3 (Testing), TECH 5 (Security)          |
| 🟢 Low    | IDEA 8 (Spectator), IDEA 9 (Chat), IDEA 10 (ELO), IDEA 11 (Replay/Export), IDEA 14 (Languages), IDEA 16 (Tournament), IDEA 17 (Home Redesign), TECH 1 (DB Indexes), TECH 4 (Performance), TECH 6 (CI/CD) |
