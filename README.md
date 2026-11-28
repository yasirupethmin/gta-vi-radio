# VICE CITY FM — GTA VI Radio

> **25 curated GTA VI radio stations streaming live 24/7 — zero backend, $0/month hosting.**
>
> **Live App:** [https://gta-vi-radio.pages.dev](https://gta-vi-radio.pages.dev) · **Repo:** [github.com/yasirupethmin/gta-vi-radio](https://github.com/yasirupethmin/gta-vi-radio)

A clean, audio-only Progressive Web App (PWA) built with **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Web Audio API**, streaming static `.opus` (with `.m4a` AAC fallback) over HTTP Range requests from **Cloudflare R2** (`7.77 GB` total across 50 files) and hosted on **Cloudflare Pages**.

---

## Key Features

- **Clean Dark Glass UI:** Responsive two-column desktop player & station directory, adaptive station ambient tinting, and a scroll-aware mobile mini-player ([`MobileMiniPlayer.tsx`](src/components/MobileMiniPlayer.tsx)).
- **Search & Genre Filtering:** Instant search across station names, genres, frequencies, **songs, and artists** (`/`), plus category tabs (`All`, `Favorites`, `Pop & 80s`, `Hip-Hop & R&B`, `Rock, Metal & Country`, `Global & Club`, `Jazz, Blues & Talk`).
- **Live Track Info & Seekable Tracklist:** Displays the currently playing song & artist in real time (hiding station intros and unidentified placeholders) alongside an expandable, filterable tracklist (`T`) to jump straight to any track.
- **Interactive FM Frequency Dial:** Visual `87.9 – 107.7 MHz` tuner scale with sliding indicator and hover station preview ([`FmTunerScale.tsx`](src/components/FmTunerScale.tsx)).
- **24/7 Broadcast Sync & Tuning SFX:** Deterministic timestamp sync (`Math.floor(Date.now() / 1000) % duration`), `From 00:00` on-demand reset, seekable scrub bar, and synthesized 150 ms FM static burst on station switches ([`staticSfx.ts`](src/audio/staticSfx.ts)).
- **Live Spectrum Visualizer:** HiDPI canvas FFT visualizer powered by Web Audio `AnalyserNode` with automatic non-CORS audio fallback ([`Visualizer.tsx`](src/components/Visualizer.tsx)).
- **Listener Extras:** Sleep timer (`15m`–`90m`), station shuffle (`R`), persistent Favorites, shareable `?station=<id>` deep-links, lock-screen Media Session controls, optional YouTube Audio Fallback, and installable PWA support.

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / Pause (`Shift + Space` toggles Mute) |
| `←` / `→` | Previous / Next station |
| `↑` / `↓` | Volume `+5%` / `-5%` |
| `R` | Random station |
| `F` | Toggle Favorite on active station |
| `L` | Toggle Live 24/7 broadcast sync |
| `T` | Toggle station tracklist |
| `M` | Mute / Unmute |
| `/` | Focus station & song search |
| `?` | Open Keyboard Shortcuts modal |

---

## Station Lineup (25 Channels)

| # | Frequency | Station | Genre | Runtime |
| --- | --- | --- | --- | --- |
| `01` | `87.9 FM` | Radio On-U | Dub / Post-Punk / Reggae | 50m |
| `02` | `88.5 FM` | Stockyard FM | Indie Electronic / Nu-Disco | 2h 38m |
| `03` | `89.3 FM` | Worldwide FM | Global Beats / Eclectic | 2h 1m |
| `04` | `90.1 FM` | Gloriana Blues Radio | Southern Blues / Soul | 1h 30m |
| `05` | `90.9 FM` | Thrillbilly Mud Club Radio | Thrash Metal / Dirty South Crunk | 1h 24m |
| `06` | `91.7 FM` | Symphony FM | Classical / Orchestral | 2h 17m |
| `07` | `92.5 FM` | The Wipe | Surf Rock / Garage Punk | 3h 20m |
| `08` | `106.6 FM` | The Chamber 106.6 | Heavy Metal / Thrash Metal | 1h 51m |
| `09` | `93.3 FM` | Leonida Jazz Radio | Contemporary Jazz / Jazz Fusion | 3h |
| `10` | `94.1 FM` | Kaleidoscope FM | Global Eclectic / World Pop & Rock | 1h 28m |
| `11` | `94.9 FM` | WKTT | Talk Radio / Satire | 1h 45m |
| `12` | `95.7 FM` | Dirty South Classics | Southern Hip-Hop / Crunk | 2h 54m |
| `13` | `96.5 FM` | Back Country Radio | Classic Country / Folk | 1h 24m |
| `14` | `97.5 FM` | Flash FM | Pop / Dance-Pop & Indie Pop | 5h 45m |
| `15` | `99.1 FM` | The Sniper of La Perle | Haitian Kompa / Caribbean & Zoe Rap | 40m |
| `16` | `99.9 FM` | The Vault Radio | Throwback R&B / Classic Hip-Hop | 1h 24m |
| `17` | `100.7 FM` | Radio La Ola | Classic Salsa / Tropical & Merengue | 2h 11m |
| `18` | `98.3 FM` | Emotion 98.3 | Power Ballads / Soft Rock | 3h 3m |
| `19` | `101.5 FM` | Honey FM | Classic R&B / Slow Jams & Soul | 5h 30m |
| `20` | `102.3 FM` | Cocoteo FM | Reggaeton / Dembow & Latin Urban | 1h 49m |
| `21` | `103.5 FM` | Vice City FM | 80s Synth-Pop & Dance | 6h 9m |
| `22` | `104.3 FM` | AfroBank FM | Afrobeats / Amapiano | 2h 26m |
| `23` | `105.1 FM` | V-Rock | Classic Rock / 80s Arena Rock | 5h 21m |
| `24` | `105.9 FM` | VCRR | Modern Hip-Hop / Trap & Florida Rap | 4h 28m |
| `25` | `107.7 FM` | Circoloco Records Radio | House / Melodic Techno | 1h 47m |

All 25 station durations in [`src/data/stations.json`](src/data/stations.json) were measured from extracted `.opus` audio via `ffprobe`.

---

## Tech Stack & Architecture

- **Frontend:** React 19, TypeScript 7, Tailwind CSS v4, Lucide icons, Vite 8, `vite-plugin-pwa` (Workbox `NetworkOnly` for `.opus`/`.m4a` streams so multi-hundred-MB files never fill browser storage).
- **Station Data & Tracklists (`src/data/`):**
  - [`stations.json`](src/data/stations.json) & [`stations.ts`](src/data/stations.ts) — Metadata, `ffprobe` durations, frequencies, and genre themes for all 25 stations.
  - [`tracklists.json`](src/data/tracklists.json) & [`tracklists.ts`](src/data/tracklists.ts) — `890` timestamped timeline entries (`794` identified songs + intro/segment/placeholder markers) with binary-search active track lookup and cross-station song/artist search.
  - [`stationHelpers.ts`](src/data/stationHelpers.ts) — Category grouping (`Pop & 80s`, `Hip-Hop & R&B`, `Rock, Metal & Country`, `Global & Club`, `Jazz, Blues & Talk`), frequency parsing, and formatting helpers.
- **Audio Engine (`src/audio/`):**
  - [`useRadioEngine.ts`](src/audio/useRadioEngine.ts) — `.opus` primary + `.m4a` fallback, CORS-safe `AnalyserNode` (automatically falls back to plain `<audio>` when CORS headers are absent), live `nowPlayingTrack` tracking, timestamp seeking (`selectStation(..., { startTimeSec })`), `localStorage` persistence, `SIGNAL LOST` handling, and optional YouTube IFrame fallback.
  - [`liveSync.ts`](src/audio/liveSync.ts) — 24/7 offset math and audio URL helpers.
  - [`staticSfx.ts`](src/audio/staticSfx.ts) — Bandpass-filtered white noise tuning static + mobile audio unlock.
  - [`mediaSession.ts`](src/audio/mediaSession.ts) — Lock-screen / media-key metadata (including active song & artist) and controls.
  - [`youtubeFallback.ts`](src/audio/youtubeFallback.ts) — Lazy-loaded hidden YouTube IFrame controller when enabled by the listener.
- **UI Components (`src/components/`):**
  - [`NowPlayingDeck.tsx`](src/components/NowPlayingDeck.tsx) & [`StationTracklist.tsx`](src/components/StationTracklist.tsx) — Live Now Playing track banner (identified tracks only), expandable filterable tracklist with click-to-seek, timeline scrub, and transport controls.
  - [`StationDirectory.tsx`](src/components/StationDirectory.tsx) — Unified 25-station browser, category/favorites tabs, and cross-station song & artist search that jumps straight to the matched track timestamp.
- **Infrastructure (`$0/month`):**
  - **Frontend CDN:** Cloudflare Pages (`https://gta-vi-radio.pages.dev`, `public/_headers`, `public/_redirects`).
  - **Static Audio CDN:** Cloudflare R2 bucket `gta-vi-radio` (`https://pub-af19efe0f62b4636bc94ef75b727b110.r2.dev/audio`, `50` files, `7.77 GB` within R2's `10 GB` free tier) with CORS (`scripts/r2-cors.json`) and HTTP `206 Partial Content` streaming.

---

## Local Development

```bash
npm install
npm run dev        # Start Vite dev server
npm run typecheck  # TypeScript check (tsc --noEmit)
npm test           # Run Vitest unit & UI tests (2 files, 19 tests)
npm run build      # Typecheck + production Vite & PWA build into dist/
```

Copy [`.env.example`](.env.example) to `.env` if you want to point `VITE_AUDIO_BASE_URL` at a custom Cloudflare R2 bucket, Internet Archive item, or local `/audio` folder.

---

## Maintenance: Re-Extracting, Uploading & Redeploying

See [`AGENTS.md`](AGENTS.md) for AI/maintainer architecture invariants and [`DEPLOYMENT.md`](DEPLOYMENT.md) for full deployment instructions.

### 1. Extract Audio Files
Prerequisites: **Python 3.9+**, **`yt-dlp[default]`** (`pip install -U "yt-dlp[default]"`), **Node.js** (`--js-runtimes node`), and **`ffmpeg` / `ffprobe`**:
```powershell
# Export Netscape cookies from a signed-in Incognito YouTube tab, then run two-step extraction:
python scripts/extract_audio.py --format opus --skip-existing --cookies "$env:USERPROFILE\Downloads\cookies.txt"
python scripts/convert_m4a.py --workers 4
```

### 2. Upload Audio to Cloudflare R2
Stations `02`, `14`, `19`, and `21` include files between `305 MB` and `342 MB`, exceeding R2's 300 MiB single-PUT limit (`wrangler r2 object put`). Use S3 multipart upload (`rclone` via `scripts/upload_r2.ps1` / `.sh`, or `boto3`):
```powershell
.\scripts\upload_r2.ps1 -Provider rclone -Bucket r2:gta-vi-radio -Prefix audio
```

### 3. Deploy Frontend to Cloudflare Pages
```powershell
npm run typecheck && npm test && npm run build
wrangler pages deploy dist --project-name gta-vi-radio
```

> **Runtime Override:** Listeners can switch stream mirror URLs or toggle **YouTube Audio Fallback** at any time via the **Settings** button in the top header.
