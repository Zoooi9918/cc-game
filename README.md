+ 黑白棋

# 🎮 CC-Games — Classic Board Games Online

A collection of **10 classic board games** playable offline on a single device, with optional **Google sign-in** and **online multiplayer** via private rooms. Built with Next.js, TailwindCSS, and MongoDB.

---

## 🎲 What Is This?

CC-Games is a web app hosting 10 fully playable board games:

| Game                    | Description                                                           |
| ----------------------- | --------------------------------------------------------------------- |
| ♔ **Chess**             | Classic 8×8 strategy with castling, en passant, promotion             |
| 🀄 **Xiangqi**          | Chinese Chess on 9×10 board with river, cannons, palace               |
| ☗ **Shogi**             | Japanese Chess — captured pieces switch sides and can be dropped back |
| ⚫ **Gomoku**           | Five in a row on a 15×15 board                                        |
| ⚪ **Go**               | Ancient territory game (9×9, 13×13, 19×19) with scoring               |
| 🔴 **Chinese Checkers** | Hop across the star-shaped board to the opposite triangle             |
| ⭕ **Morris**           | Nine Men's Morris — form mills, capture opponent stones               |
| 🦁 **Jungle**           | Animal Chess with 8 ranked animals, rat beats elephant                |
| 🎖️ **Junqi**            | Army Chess with military ranks, mines, and flags                      |
| ◆ **Fanorona**          | Malagasy strategy — capture by approach or withdrawal                 |

### Features

- **Offline play** — All games work without sign-in; two players take turns on the same device
- **Online multiplayer** — Sign in with Google, create a private room, share the 6-digit room code with a friend
- **Game history** — Tree-based undo/redo/mock mode for exploring alternative lines
- **Board rotation** — Rotate the board 180° in directional games (Chess, Xiangqi, Shogi, Jungle, Junqi, Fanorona, Chinese Checkers)
- **Theme support** — Light, Dark, and System modes
- **Bilingual** — Full English and Chinese Simplified (中文简体) support
- **Responsive** — Boards maximize to fill available screen space on any device

### Online Multiplayer System

- **Google SSO** sign-in via NextAuth
- **Room creation** — Pick a game, choose your side (先手 First / 后手 Second / 随机 Random), get a 6-char room code
- **Room joining** — Enter the room code to join a friend's room
- **Live sync** — Polling-based state synchronization (1.5s interval)
- **No random matchmaking** — Private rooms only, designed for playing with friends
- **Undo/redo/mock disabled** in online mode; turn enforcement prevents out-of-turn moves
- **Rooms expire** after 24 hours (MongoDB TTL)
- **User profiles** stored in MongoDB (email, name, avatar, last login)

---

## 🛠️ Tech Stack

| Layer      | Technology                                |
| ---------- | ----------------------------------------- |
| Framework  | Next.js 16 (App Router, Turbopack)        |
| Language   | TypeScript 5                              |
| Styling    | TailwindCSS v4 with CSS custom properties |
| Auth       | NextAuth v4 with Google OAuth             |
| Database   | MongoDB (Atlas) via native driver         |
| Deployment | Vercel                                    |

---

## 📋 Setup Guide

### 1. Clone and install

```bash
git clone <your-repo-url>
cd cc-games
npm install
```

### 2. Set up MongoDB Atlas

1. Go to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a free account (or sign in)
2. Click **"Build a Database"** → choose the **Free Shared (M0)** tier
3. Pick a cloud provider and region close to your Vercel deployment region
4. Create a **database user** (username + password) — save these credentials
5. Under **Network Access**, click **"Add IP Address"** → select **"Allow Access from Anywhere"** (`0.0.0.0/0`) so Vercel's serverless functions can connect
6. Once the cluster is ready, click **"Connect"** → **"Drivers"** → copy the connection string. It looks like:
   ```
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
7. Replace `<username>` and `<password>` with the database user credentials you created
8. Append your database name to the path, e.g.:
   ```
   mongodb+srv://myuser:mypass@cluster0.xxxxx.mongodb.net/cc-games?retryWrites=true&w=majority
   ```

> **Indexes (optional but recommended):** Once your app has written data, create a TTL index on the `rooms` collection so expired rooms are auto-deleted:
>
> In the Atlas UI → Browse Collections → `rooms` collection → Indexes → Create Index:
>
> - Field: `expiresAt`, Type: `1`
> - Options: `{ expireAfterSeconds: 0 }`

### 3. Set up Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Create a new project (or use an existing one)
3. Go to **"OAuth consent screen"** → configure as **External**, fill in the app name
4. Go to **"Credentials"** → **"Create Credentials"** → **"OAuth 2.0 Client ID"**
5. Application type: **Web application**
6. Add **Authorized redirect URIs**:
   - For local dev: `http://localhost:3000/api/auth/callback/google`
   - For production: `https://your-domain.vercel.app/api/auth/callback/google`
7. Copy the **Client ID** and **Client Secret**

### 4. Configure environment variables

Edit the `.env.local` file in the project root:

```env
# NextAuth
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=<generate with: openssl rand -base64 32>

# Google OAuth
GOOGLE_CLIENT_ID=<your-google-client-id>
GOOGLE_CLIENT_SECRET=<your-google-client-secret>

# MongoDB Atlas
MONGODB_URI=mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/cc-games?retryWrites=true&w=majority
```

> Generate `NEXTAUTH_SECRET` by running: `openssl rand -base64 32`

### 5. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Offline games work immediately. Online features require the env vars above.

---

## 🚀 Deploy to Vercel

### 1. Push to GitHub

```bash
git add .
git commit -m "Initial commit"
git push origin main
```

> `.env.local` is already in `.gitignore` — your secrets will NOT be pushed.

### 2. Import project on Vercel

1. Go to [vercel.com](https://vercel.com) → **"Add New Project"**
2. Import your GitHub repository
3. Vercel auto-detects Next.js — leave the default settings

### 3. Add environment variables on Vercel

In the Vercel project dashboard → **Settings** → **Environment Variables**, add these:

| Key                    | Value                                    | Environment         |
| ---------------------- | ---------------------------------------- | ------------------- |
| `NEXTAUTH_URL`         | `https://your-domain.vercel.app`         | Production          |
| `NEXTAUTH_SECRET`      | _(same value you generated)_             | Production, Preview |
| `GOOGLE_CLIENT_ID`     | _(from Google Cloud Console)_            | Production, Preview |
| `GOOGLE_CLIENT_SECRET` | _(from Google Cloud Console)_            | Production, Preview |
| `MONGODB_URI`          | _(your MongoDB Atlas connection string)_ | Production, Preview |

> **Important:** Set `NEXTAUTH_URL` to your actual Vercel domain (e.g., `https://cc-games.vercel.app`). If you use a custom domain, use that instead.

### 4. Redeploy

After adding env vars, go to **Deployments** → click the **three dots** on the latest deployment → **Redeploy**. This ensures the new env vars take effect.

### 5. Update Google OAuth redirect URI

Go back to [Google Cloud Console](https://console.cloud.google.com/apis/credentials), edit your OAuth client, and add the production redirect URI:

```
https://your-domain.vercel.app/api/auth/callback/google
```

---

## 📁 Project Structure

```
app/
  page.tsx                        # Home page — game gallery
  layout.tsx                      # Root layout with nav + providers
  globals.css                     # Theme CSS custom properties
  auth/signin/page.tsx            # Google sign-in page
  play/page.tsx                   # Online hub — create/join room
  play/[roomId]/page.tsx          # Room — lobby + game
  api/auth/[...nextauth]/route.ts # NextAuth handler
  api/rooms/route.ts              # POST create, GET list rooms
  api/rooms/[roomId]/route.ts     # GET room, PATCH join, DELETE close
  api/rooms/[roomId]/move/route.ts# POST send move, GET poll state
  chess/page.tsx                  # Each game has its own route
  xiangqi/page.tsx
  shogi/page.tsx
  gomoku/page.tsx
  go/page.tsx
  chinese-checkers/page.tsx
  morris/page.tsx
  jungle/page.tsx
  junqi/page.tsx
  fanorona/page.tsx

components/
  Navigation.tsx                  # Top nav bar with game links + auth
  GameControls.tsx                # Shared undo/redo/mock/online controls
  GameInstructions.tsx            # Collapsible how-to-play panel
  AuthProvider.tsx                # NextAuth SessionProvider wrapper
  chess/ChessGame.tsx             # Game UI components (one per game)
  xiangqi/XiangqiGame.tsx
  ...

lib/
  Providers.tsx                   # ThemeProvider + I18nProvider + AuthProvider
  ThemeContext.tsx                 # Light/Dark/System theme
  I18nContext.tsx                  # English/Chinese locale
  translations.ts                 # All UI strings (en + zh)
  useGameHistory.ts               # Tree-based game history (undo/redo/mock)
  useOnlineGame.tsx               # Online context + polling hook
  mongodb.ts                      # MongoDB connection helper
  auth.ts                         # NextAuth config (Google + user upsert)
  types/room.ts                   # Room types, game roles, room code generator
  games/
    chess.ts                      # Pure game logic (one per game)
    xiangqi.ts
    shogi.ts
    gomoku.ts
    go.ts
    chineseCheckers.ts
    morris.ts
    jungle.ts
    junqi.ts
    fanorona.ts
```

---

## 📝 Changelog

### v0.1.0 — Initial Release

- 10 board games with complete game logic and interactive UI
- Local two-player mode (pass-and-play on same device)
- Tree-based game history with undo, redo, and mock mode
- Board rotation for directional games
- Light/Dark/System theme support
- Bilingual UI (English + Chinese Simplified)
- Responsive board sizing — fills available screen space
- Google SSO authentication via NextAuth
- Online multiplayer with private room system (6-char codes)
- MongoDB Atlas integration for user profiles and room state
- Polling-based game state sync (1.5s interval)
- Room side selection: 先手 (First), 后手 (Second), 随机 (Random)
- Online mode disables undo/redo/mock and enforces turn order
- Rooms auto-expire after 24 hours
