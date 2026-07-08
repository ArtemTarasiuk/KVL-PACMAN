# KVL Arcade

**Internal Company Challenge** — a cross-platform desktop maze-chase arcade
game for KVL Group / KVL Projektmanagement Berlin GmbH.

Built with **Electron + Vite + TypeScript** and HTML Canvas. No game engine, no
CDN, no external assets — everything is local or drawn programmatically. This is
an original game inspired by classic arcade maze mechanics; it uses no
copyrighted names, sprites, sounds, logos, or maps.

---

## Requirements

- Node.js 18+ (LTS recommended)
- npm 9+

## 1. Install dependencies

```bash
npm install
```

## 2. Run in development

```bash
npm run dev
```

Launches Electron with Vite HMR for the renderer.

## 3. Build for Windows

```bash
npm run build:win
```

Produces an NSIS installer under `release/<version>/`. The installer is
per-machine, suitable for later deployment via Microsoft Intune.

## 4. Build for macOS

```bash
npm run build:mac
```

Produces a `.dmg` under `release/<version>/`. Run this on macOS.

> `npm run build:dir` creates an unpacked build (no installer) for quick local
> testing on the current platform.

## 5. Web / PWA build (runs in Edge/Chrome, no local .exe)

```bash
npm run dev:web        # dev server (HMR)
npm run build:web      # static site → dist-web/
npm run preview:web    # serve the production build locally
```

The browser build runs the **same** renderer/game code with no Electron and no
Node APIs. It is the recommended distribution path where corporate Microsoft
Defender ASR blocks unsigned executables — nothing is installed as a custom
`.exe`. See **[Web hosting & deployment](#web-hosting--deployment)** below.

---

## Deployment

### Build artifacts

`electron-builder` writes to `release/<version>/`:

| Platform | Artifact |
| -------- | -------- |
| Windows  | `KVL-Arcade-<version>-Setup.exe` (NSIS, x64, per-machine) |
| macOS    | `KVL-Arcade-<version>.dmg` |

The app icon is a placeholder at `build/icon.png` (auto-converted to `.ico` /
`.icns`). Replace it with an approved icon before wider distribution.

### Windows / Microsoft Intune

The Windows installer is **NSIS, x64, per-machine**, so it installs under
`C:\Program Files\KVL Arcade` and runs in the **SYSTEM** context via Intune.

**Silent install** (SYSTEM / admin):

```bat
KVL-Arcade-<version>-Setup.exe /S
```

**Silent uninstall:**

```bat
"C:\Program Files\KVL Arcade\Uninstall KVL Arcade.exe" /S
```

**Package for Intune** (wrap the installer into `.intunewin`):

```bat
IntuneWinAppUtil.exe -c release\<version> -s KVL-Arcade-<version>-Setup.exe -o <out-folder>
```

**Intune app settings:**

| Setting | Value |
| ------- | ----- |
| Install command | `KVL-Arcade-<version>-Setup.exe /S` |
| Uninstall command | `"C:\Program Files\KVL Arcade\Uninstall KVL Arcade.exe" /S` |
| Install behavior | **System** (per-machine) |
| Device restart behavior | **No specific action** (install needs no reboot) |
| Return codes | `0` = success |
| Assignment (device group) | `KVL IT DG - Company Windows Devices` |

**Detection rule** (file-based, most robust):

- Rule type: **File**
- Path: `C:\Program Files\KVL Arcade`
- File: `KVL Arcade.exe`
- Detection method: **File version** `≥ <version>` (e.g. `0.1.0`)

> The exe's file version tracks `package.json` `version`, so bumping the version
> makes Intune re-detect and upgrade cleanly. `deleteAppDataOnUninstall` is on,
> so uninstall also removes the per-user app data for a clean re-deploy.

### macOS

`npm run build:mac` (on macOS) produces `KVL-Arcade-<version>.dmg`. Users drag
**KVL Arcade** to Applications.

> **Signing / notarization is NOT configured yet.** Unsigned builds are blocked
> by Gatekeeper. For internal testing, open via right-click → **Open**, or clear
> quarantine: `xattr -dr com.apple.quarantine "/Applications/KVL Arcade.app"`.
> Add an Apple Developer ID signing + notarization step before distributing.

### Pre-release verification checklist

```text
[ ] npm run typecheck        # types clean
[ ] npm test                 # unit tests pass
[ ] npm run build            # renderer/main/preload bundle
[ ] npm run build:win        # Windows installer (on Windows)
[ ] npm run build:mac        # macOS dmg (on macOS)
[ ] Run the dev Leaderboard Diagnostics (all 6 steps green)
[ ] Live leaderboard test on two devices (distinct device_id, best-score wins)
[ ] Bump package.json version before a re-deploy
```

---

## Web hosting & deployment

The static site in `dist-web/` is a self-contained SPA + PWA. It uses only the
Supabase **publishable** key over HTTPS (same as the desktop build), so it needs
no server of its own.

### How the web/PWA build works

- One renderer, two hosts. Platform-specific bits sit behind a
  `PlatformProvider` (`src/renderer/platform/`): `ElectronPlatform` (preload
  bridge) or `WebPlatform` (localStorage). `createPlatform()` picks at runtime.
- **device_id** and the **offline pending-score queue** live in `localStorage`
  in the browser (in Electron they live in userData). The Supabase leaderboard
  and offline sync work identically in both.
- **App version** comes from a build-time constant (`__APP_VERSION__`).
- The **Quit** button is hidden on the web; **PWA** support adds a manifest,
  theme color, icons and a service worker that caches the app shell so the game
  reopens offline. If offline, scores queue locally and sync on reconnect.

### Base path

`vite.web.config.ts` reads `WEB_BASE` (default `/`):

| Host | Base | How |
| ---- | ---- | --- |
| Azure SWA / Vercel (root) | `/` | default |
| GitHub Pages (subpath) | `/<repo>/` | `WEB_BASE=/kvl-arcade/ npm run build:web` |

The manifest, icons and service worker use **relative** paths, so both root and
subpath hosting work without extra config.

### Azure Static Web Apps (root hosting)

1. Azure Portal → **Create a resource → Static Web App**. Link this GitHub repo.
2. Build settings — **App location:** `/`, **Output location:** `dist-web`,
   **Build command:** `npm run build:web` (or use the provided workflow).
3. Add the deployment token as repo secret `AZURE_STATIC_WEB_APPS_API_TOKEN`
   (the included [`azure-static-web-apps.yml`](.github/workflows/azure-static-web-apps.yml)
   builds with `WEB_BASE=/` and uploads `dist-web`).
4. Security headers ship in [`web/public/staticwebapp.config.json`](web/public/staticwebapp.config.json)
   (copied to the site root): CSP, `X-Content-Type-Options`, `Referrer-Policy`,
   `Permissions-Policy`, plus the correct `.webmanifest` MIME type. Supabase is
   allowed in `connect-src`; the SW/manifest are unaffected.
5. The **250 MB** app-size limit is ample — this build is well under ~1 MB.

### GitHub Pages (subpath hosting)

1. Push to `master`. The workflow
   [`deploy-pages.yml`](.github/workflows/deploy-pages.yml) builds with
   `WEB_BASE=/<repo-name>/` and deploys.
2. Repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. URL format: `https://<owner>.github.io/<repo>/`
   (e.g. `https://kvl.github.io/kvl-arcade/`).
4. To build the same subpath locally:
   `WEB_BASE=/kvl-arcade/ npm run build:web`.
5. **Limitation:** GitHub Pages cannot send custom **response headers**, so
   `staticwebapp.config.json` / `vercel.json` are ignored there. The build's
   **`<meta>` CSP** is the portable fallback and still applies. The subpath
   deploy is unaffected. Use Azure SWA or Vercel when header-level CSP,
   `Referrer-Policy`, etc. are required.

### Vercel (root hosting)

1. Vercel → **Add New → Project** → import this repo.
2. [`vercel.json`](vercel.json) sets **Build command** `npm run build:web`,
   **Output directory** `dist-web` (Framework preset: *Other*, base `/`) and the
   same **security headers** (CSP, `X-Content-Type-Options`, `Referrer-Policy`,
   `Permissions-Policy`) via its `headers` block. Static asset routing is kept.
3. Deploy. Vercel serves at the project's root domain.

> **Licensing note:** Vercel's **Hobby** plan is for personal/non-commercial use.
> A company deployment likely needs a **Pro/Team** plan (or prefer Azure SWA).

### Company deployment via Intune / Edge (no ASR block)

Because the web build ships **no custom unsigned `.exe`**, Microsoft Defender
Exploit Guard / ASR has nothing to block — the game runs inside Edge/Chrome.

- **Intune Web link app:** *Apps → Add → Web link*, URL = the hosted site,
  assign to the device/user group. Adds an Edge shortcut/tile.
- **Installed Edge PWA:** open the site in Edge → **… → Apps → Install this
  site as an app**. Or push via Intune Settings Catalog
  (*Microsoft Edge → Web apps to install / Configure a list of installed web apps*)
  using the site URL, so it installs the PWA silently.

> The Electron installer (Milestone 5) remains a valid future path **once code
> signing is in place**; until then the web/PWA build is the ASR-safe option.

### Security headers on hosted static sites

The production web build injects a strict `<meta>` CSP (no `'unsafe-inline'`,
`connect-src` limited to self + Supabase). For defense in depth the same policy
plus `X-Content-Type-Options: nosniff`, `Referrer-Policy` and `Permissions-Policy`
(`fullscreen=(self)` — the game uses the Fullscreen API) are sent as **HTTP
headers**:

| Host | Header source |
| ---- | ------------- |
| Azure SWA | [`web/public/staticwebapp.config.json`](web/public/staticwebapp.config.json) |
| Vercel | [`vercel.json`](vercel.json) `headers` |
| GitHub Pages | not supported — `<meta>` CSP fallback only |

### Service worker updates (releasing a new version)

The SW names its cache per release: `registerSW.ts` registers `sw.js?v=<version>`
and the SW derives `kvl-arcade-<version>` from that query. A new version =
a new script URL = install → activate → **old caches purged**.

> **To ship a new app shell:** bump `version` in `package.json`, then rebuild /
> redeploy. On their next visit users get the new `index.html` (served
> network-first), which registers the new SW version and replaces the cache.
> No manual cache-busting needed.

### Web release checklist

```text
[ ] npm run typecheck
[ ] npm test
[ ] npm run build:web
[ ] npm run preview:web           # smoke-test the production bundle
[ ] Run the dev Leaderboard Diagnostics (all 6 steps green)
[ ] Submit a score; confirm it appears on the leaderboard
[ ] Open on a second browser/device → distinct device_id, best-score wins
[ ] Install as a PWA in Edge/Chrome (… → Apps → Install)
[ ] Bump package.json version, redeploy, verify the SW updates
    (DevTools → Application → Service Workers shows the new version;
     old kvl-arcade-* cache is removed)
```

---

## Controls

- **Move:** Arrow keys or WASD
- **Pause:** ESC (Resume / Restart Level / Quit to Menu)
- Collect every dot to clear a level. Grab a glowing power orb to turn the
  ghosts vulnerable for 8 seconds and eat them for escalating bonus points.

## Testing

```bash
npm test          # run the unit test suite (Vitest)
npm run test:watch
```

Covers enemy pathfinding/movement, collision detection, the Power Mode timer,
score bonuses and the life system.

---

## Project structure

```
src/
  main/         Electron main process (window, IPC)
  preload/      Secure contextBridge API
  renderer/     UI + game (Chromium/DOM context)
    game/       GameEngine (loop/logic) + GameRenderer (drawing),
                Player, Enemy, Maze, InputManager, ScoreManager,
                LivesManager, PowerMode, Effects, pathfinding,
                enemyBehaviors, collision, scoring, config
    components/ MainMenu, NameEntry, GameScreen, LeaderboardScreen,
                SettingsScreen
    services/   ILeaderboardProvider + MockLeaderboardProvider,
                AudioManager (Web Audio), Settings
    assets/     Local images (logo.png placeholder)
  shared/       Types shared across modules
tests/          Vitest unit tests (pure game logic)
supabase/       Backend schema + notes (future milestone, not wired in)
```

### Branding assets

Drop a real logo at `src/renderer/assets/logo.png` to replace the generated
placeholder. Do **not** commit the official KVL logo unless approved for this
use.

---

## Security model

- Renderer has **no** direct Node.js/filesystem access (`nodeIntegration: false`,
  `contextIsolation: true`, `sandbox: true`).
- The only main↔renderer surface is a tiny `electronAPI` exposed via
  `contextBridge`: app info, quit, device id, and the offline score queue.
- The renderer talks to Supabase directly over HTTPS using only the
  **publishable** key (subject to Row Level Security). No PostgreSQL connection
  string and no service-role key are used anywhere.
- Submissions are validated (name length, score/level ranges) before sending.

---

## Online leaderboard (Supabase)

Scores are stored in Supabase (`public.scores`) with **one best score per
device**, keyed by a stable `device_id`.

- **Setup & schema:** see [`supabase/README.md`](supabase/README.md) and
  [`supabase/schema.sql`](supabase/schema.sql). Run the SQL once in the Supabase
  SQL editor.
- **RLS assumptions:** public read; anonymous insert/update constrained by value
  checks. The client only writes a *strictly better* result for its own device.
- **Best-score rule:** a new result is saved only if the score is higher — or,
  on an equal score, the level is higher. `player_name` and `updated_at` are
  refreshed whenever a better result is saved.

### Offline behaviour / sync

- If Supabase is unreachable, the submission is written to a **pending queue**
  and retried automatically on the next successful call (fetch or submit).
- The leaderboard screen shows a loading state, then live data, or the **last
  known cached scores** with an "offline" hint if the fetch fails.

### Where local data is stored

Both live in **Electron `userData`** (never the renderer, never localStorage):

| Data           | File (in `app.getPath('userData')`) |
| -------------- | ----------------------------------- |
| Device id      | `device-id`                         |
| Pending scores | `pending-scores.json`               |

The renderer reaches them only through the minimal `electronAPI` IPC bridge.

### Why not a direct PostgreSQL connection string?

A `postgres://…` string carries credentials with broad database access and
bypasses Row Level Security. Using the PostgREST endpoint with the publishable
key keeps every request under RLS and ships no privileged secret in the app.

### Leaderboard diagnostics (developer only)

A live verification screen exercises the real project (using only the
publishable key): fetch top scores, submit a test score, confirm a **worse**
score does not overwrite, confirm a **better** score does, and surface raw
Supabase errors.

- **In dev:** run `npm run dev` — a **"Diagnostics (dev)"** button appears on the
  main menu. Open it and click **Run full sequence**.
- **In a production build:** it is hidden by default. Enable explicitly with:

  ```bash
  # Windows PowerShell
  $env:VITE_ENABLE_DIAGNOSTICS="true"; npm run build
  # bash
  VITE_ENABLE_DIAGNOSTICS=true npm run build
  ```

The diagnostic writes to a single, clearly-labelled row (`device_id =
"diagnostic-device"`, name `DIAGNOSTIC`) and parks it at score 0 when finished,
so it does not pollute the real top-10. Remove it manually if desired:
`delete from public.scores where device_id = 'diagnostic-device';`

---

## Milestone scope

### ✅ Milestone 1

- Electron + Vite + TypeScript skeleton, electron-builder config
- App window, screen router, main menu, name entry, game screen, leaderboard
- Canvas grid maze, wall collision, keyboard-controlled player, dots, score
- Leaderboard **interfaces** + mock provider (localStorage)

### ✅ Milestone 2 (this build)

- **Four enemies**, each with a distinct personality (chaser, ambusher,
  wanderer, erratic) using BFS shortest-path AI and smooth interpolation
- **Lives** (3) with life-loss reset and a **Game Over** screen
  (Play Again / Back to Menu)
- **Level progression:** dots regenerate, enemies get slightly faster
- **HUD:** name, score, level, lives, pause hint
- **Pause** (ESC): Resume / Restart Level / Quit to Menu
- **Power Mode** (8s): power orbs, fleeing/edible enemies, eyes-only respawn,
  escalating eat bonuses (200/400/800/1600)
- **Bonus items** spawning every 20–40s
- **Animations:** player mouth, enemy interpolation, dot pops, life-loss flash
- **Procedural sound** via Web Audio API (no audio files) + mute
- **Settings** screen: master volume, mute, fullscreen
- **Unit tests** (Vitest) for enemy movement, collisions, power timer,
  score bonuses and lives

### ✅ Milestone 3 (this build)

- **Live Supabase leaderboard** (`SupabaseLeaderboardProvider`) — top 10, one
  best score per `device_id`, upsert with best-score rule
- **Stable device id** generated once and stored in Electron userData, exposed
  via IPC
- **Offline resilience:** pending queue in userData, auto-sync on reconnect,
  cached last-known scores with online/offline states in the UI
- **Game Over** submits the final score, then refreshes the leaderboard
- Submission **validation** and renderer-safe key handling
- Tests for best-score logic, pending queue, device-id persistence and
  leaderboard sorting/fallback

### ✅ Milestone 5 (this build)

- **Windows installer** hardened for Intune: NSIS, x64, per-machine (SYSTEM),
  clean uninstall, named shortcut, placeholder app icon
- **macOS** DMG config verified (signing/notarization documented as pending)
- **Deployment docs:** silent install/uninstall, Intune detection rule, install
  behavior, restart behavior, `.intunewin` packaging
- **App version** shown on the Settings screen (from `package.json`)
- Pre-release verification checklist

### ✅ Milestone 6 — Web / PWA (this build)

- **Browser/PWA build** of the same renderer/game → static site in `dist-web`
  (`dev:web` / `build:web` / `preview:web`); Electron build unchanged
- **Platform abstraction** (`PlatformProvider`): Electron vs Web (localStorage
  device id + offline queue, build-time version, Quit hidden)
- **PWA:** manifest, dark theme color, placeholder icons, service-worker
  app-shell cache; leaderboard + offline sync work in the browser
- **Hosting:** base-path aware for Azure SWA / Vercel (root) and GitHub Pages
  (subpath); CI workflows + `vercel.json`; Intune Web-link / Edge-PWA docs
  (ASR-safe, no unsigned `.exe`)

### 🔜 Next planned milestones

- **M4 — Content & polish:** multiple maze layouts, difficulty curve, high-score
  entry flow, extra bonus/fruit variety
- **Signing:** Windows code signing + macOS Developer ID signing & notarization
```

