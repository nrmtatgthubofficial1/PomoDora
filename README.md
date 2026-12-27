# PomoDora — 4K Diorama Pomodoro

> **Developed by NRMT** · © 2026 NRMT — **All Rights Reserved (Proprietary Software)**

![PomoDora — Sea to Summit 4K Diorama](public/worlds/sea-to-summit-thumb.webp)

[![Developer: NRMT](https://img.shields.io/badge/Developer-NRMT-e6b85c)](#license--ownership)
[![License: All Rights Reserved](https://img.shields.io/badge/License-All%20Rights%20Reserved-d9534f)](LICENSE)
[![4K UHD](https://img.shields.io/badge/Wallpapers-9%20%C3%97%204K%20UHD-67d4c8)](#9-4k-uhd-worlds)
[![PWA Ready](https://img.shields.io/badge/App-Desktop%20%26%20Mobile%20PWA-92cf9d)](#desktop--mobile-installation)

**PomoDora** is an interactive **4K diorama Pomodoro app & website** developed by **NRMT**. Instead of staring at a boring ticking clock, watch a glowing golden trail climb across 9 ultra-sharp 4K worlds — with procedural brown noise, harmonica cues, an interactive first-run tutorial, distraction-free writing, and **real-time two-user, multi-device adaptive interfaces**.

---

## Key Features

### Interactive Tutorial & Developer Credit
- Built-in **5-step interactive PomoDora Tutorial** shown automatically on first visit.
- Reopen anytime via the **`?`** button in the top dock, inside **Settings → Open PomoDora Tutorial**, or by pressing **`?`**.
- Displays **NRMT** attribution inside the Tutorial, Sync Hub, Settings, HTML metadata, and desktop/server startup banners.

### 9 4K UHD Worlds
All built-in wallpapers are mastered at **`3840×2160` WebP**, with smooth 650 ms crossfades, animated dusk → night → dawn color grading, interactive click-to-jump waypoints, and world-specific particles.

| World | Category | Journey | Source |
| :--- | :--- | :--- | :--- |
| **Sea to Summit** | Alpine | `0 → 2960 M` (River mouth dusk → lower lake → west ridge → dawn summit) | Painted 4K diorama |
| **Surface to Abyss** | Water | `0 → 3800 M` (Sunlit coral shelf → kelp ridge → hydrothermal vents) | Painted 4K diorama |
| **Basecamp to Orbit** | Cosmic | `0 → 400 KM` (Desert mesa → aurora veil → lunar rim) | Painted 4K diorama |
| **Mount Fuji Sunset** | Alpine | `830 → 3776 M` (Mirror lake → Subaru Line → 5th Station → summit) | 90 MP CC0 → 4K |
| **Grand Canyon Rim** | Nature | `740 → 2130 M` (Inner gorge → Redwall ledge → sunlit South Rim) | CC0 → 4K |
| **Dolomites Cloud Peaks** | Alpine | `1850 → 2999 M` (Cloud base → Saddle Pass → Cima Grande) | 45 MP CC → 4K |
| **Sea of Clouds Karsts** | Fantasy | `220 → 1480 M` (Rice valley → cloud deck → karst peak) | 25 MP CC → 4K |
| **Iceland Aurora Lake** | Cosmic | `0 → 1240 M` (Frozen shore → Mývatn ice → Aurora Point) | 31 MP CC → 4K |
| **Arashiyama Bamboo** | Nature | `40 → 420 M` (Grove gate → moss path → upper canopy) | 28 MP CC → 4K |

- Upload your own **custom 4K wallpaper** (stored offline in IndexedDB).
- Download any built-in 4K wallpaper directly from Settings.
- Third-party Wikimedia Commons photo attributions are listed in [public/worlds/CREDITS.md](public/worlds/CREDITS.md).

### 5 Adaptive Interfaces (Two Users & Multi-Device Sync)
User A and User B can run **different layouts on every device type** (Laptop/PC, Tablet, Mobile) — and you can remotely switch any connected device's layout live from the **Sync Hub**.

| Layout | Best For | Experience |
| :--- | :--- | :--- |
| **Diorama** | Desktop / TV / Tablet | Full-bleed 4K painted world, top-left thin clock, proportional segment bar, altitude, waypoint pills, cinema idle fade |
| **Zen Minimal** | Zero distraction | Oversized calm clock over breathing dusk-to-dawn gradient wash |
| **Cockpit** | Laptop / PC | Split desk workspace with framed live map, checkpoints, Field Notes, sound mixer & connected devices |
| **Remote** | Mobile / Side screen | Thumb-friendly circular arc, giant Play/Pause/`±5m` controls, quick sound pills, tasks & partner cheers |
| **Duo (Split)** | Two users together | Side-by-side live view of both users with independent accents, trails, clocks & silent pings |

- **Shared Clock** *or* **Independent Co-Working Mode** (body-doubling with both glowing orbs climbing together on the map).
- **Scannable QR Code** pairing on local Wi-Fi.
- **Zero-error static website mode:** when deployed without a backend, runs seamlessly offline-first via `localStorage` + Service Worker.

### Audio Engine (Pure Web Audio, Zero External Files)
- Warm deep **brown noise** plus mixable **pink**, **white**, **ocean surf**, **soft rain**, **ridge wind**, and **campfire crackle**.
- Optional **audio auto-match** per world and gentle **break ducking**.
- **5 gentle wooden taps** before every phase switch + **harmonica chord** cue (or Tibetan bowl, acoustic chime, or silent).
- Soft keystroke sound inside the **Field Notes Writer**.

### Productivity Extras
- **Field Notes Writer** with soft key sounds, word goal & `.md` export.
- **Checkpoints (Tasks)** linked to focus legs (personal or shared).
- **Expedition Logbook / Journal** with KPI stats, 7-day bar chart, streak counter & CSV export.
- **Break Breathing Pacer** (`calm`, `box`, `4-7-8`).
- **Document Picture-in-Picture** mini floating timer (Chrome/Edge desktop), **Wake Lock**, **Notifications**, **Haptics**, and **MediaSession lock-screen controls**.

---

## Quick Start (Local Full-Stack + Multi-Device Sync)

```bash
npm install
npm run build
npm start
```

Open `http://localhost:4173` on your PC, then open the printed Network URL (or scan the QR code inside the **Sync Hub**) on your phone or second laptop on the same Wi-Fi.

```bash
# Development (Vite hot reload + live WebSocket sync server)
npm run dev

# Full validation (server syntax + TypeScript check + production build)
npm run check
```

---

## Keep Source Code Private & Deploy as a Website

> **Important GitHub Privacy Tip:** To prevent others from viewing, copying, or forking your code, set your GitHub repository visibility to **Private**!
> - **GitHub Pages (free plan)** requires a *public* repository.
> - **Vercel, Netlify, Render, Railway & Fly.io** all let you deploy a **live public website directly from a Private GitHub repo** so your source code stays private!

- **Render (Full-Stack + Live WebSocket Sync from Private Repo):** Connect the repo using [render.yaml](render.yaml).
- **Railway (Full-Stack from Private Repo):** Connect the repo using [railway.json](railway.json).
- **Fly.io (Full-Stack + Persistent Disk):** Run `fly launch --copy-config` using [fly.toml](fly.toml).
- **Vercel / Netlify (Static Website from Private Repo):** Import repo — [vercel.json](vercel.json) and [netlify.toml](netlify.toml) are ready.
- **GitHub Pages (only if using Public repo or GitHub Pro):** Enable **Settings → Pages → Source → GitHub Actions** ([.github/workflows/ci-and-pages.yml](.github/workflows/ci-and-pages.yml)).

---

## Desktop & Mobile Installation

- **Windows Desktop App Window:** Double-click `Launch-Desktop.bat` (or run `npm run desktop`) to start the server and open a frameless `--app=` window via Edge/Chrome.
- **macOS / Linux:** Run `./launch-desktop.sh`.
- **Install PWA (Mobile & Desktop):**
  - **iOS Safari:** *Share → Add to Home Screen*
  - **Android Chrome:** *Install app*
  - **Desktop Edge / Chrome:** Click the *Install* icon in the address bar.

---

## Keyboard Shortcuts

| Key | Action | Key | Action |
| :--- | :--- | :--- | :--- |
| `Space` | Play / Pause | `W` | Field Notes Writer |
| `N` | Skip phase | `T` | Checkpoints (Tasks) |
| `R` | Reset journey | `J` | Expedition Logbook |
| `G` | Cycle 4K world | `A` | Audio Mixer |
| `M` | Mute / Unmute | `D` | Sync Hub & QR |
| `H` | Pure Video UI mode | `S` | Settings & 4K Gallery |
| `F` | Fullscreen | `?` | Open PomoDora Tutorial |

---

## Push This Private Repo to GitHub

```powershell
cd "c:\Users\rajni\OneDrive\Documents\MY APPS\Pomodoro"
npm run check
git init -b main
git add .
git commit -m "Initial commit: PomoDora by NRMT"
git remote add origin https://github.com/<your-username>/PomoDora.git
git push -u origin main
```

---

## License & Ownership

**Copyright © 2026 NRMT. All Rights Reserved.**

**PomoDora** is **proprietary, closed-source software** developed by **NRMT**. Unauthorized copying, modification, redistribution, sublicensing, or derivative works are strictly prohibited. See [LICENSE](LICENSE) for details.

- Third-party Wikimedia Commons 4K photographs remain governed by their respective CC0 / CC BY-SA licenses listed in [public/worlds/CREDITS.md](public/worlds/CREDITS.md).
- Concept inspired by **Faye Can Focus — *Sea to Summit***.
