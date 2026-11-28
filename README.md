# VICE CITY FM — GTA VI Radio (25 Stations · $0 Hosting)

A 100% free, zero-backend **GTA VI Radio** audio-streaming Progressive Web App (PWA) featuring all **25 curated stations**, a Vice City neon circular Radio Wheel, 24/7 live broadcast timestamp sync, synthesized FM tuning static, native lock-screen controls, and a self-hosted static audio kit for **Cloudflare R2 / Internet Archive** + **Cloudflare Pages**.

---

## Current Status: Live & Verified ($0/month)

- **Live Frontend (Cloudflare Pages):** [https://gta-vi-radio.pages.dev](https://gta-vi-radio.pages.dev) (`gta-vi-radio` project, built with `VITE_AUDIO_BASE_URL=https://pub-af19efe0f62b4636bc94ef75b727b110.r2.dev/audio`).
- **Live Audio CDN (Cloudflare R2):** Bucket `gta-vi-radio` (`ENAM`) serving all **50 static audio files** (`25` `.opus` + `25` `.m4a`, `7.77 GB` total — within R2's `10 GB` free tier) under `audio/` with CORS (`scripts/r2-cors.json`), `Cache-Control: public, max-age=31536000, immutable`, and verified HTTP `206 Partial Content` byte-range streaming.
- **Exact Station Durations (`25/25`):** All 25 station durations in [`src/data/stations.json`](src/data/stations.json) were measured via `ffprobe` from the extracted `.opus` files (`src/data/stations.ts` imports `stations.json` directly).
- **Full Static-Audio Engine & Vice City UI:** `.opus` -> `.m4a` fallback, CORS-safe Web Audio `AnalyserNode`, 150 ms tuning static SFX, 24/7 live timestamp sync, Media Session API, 25-station desktop Radio Wheel, mobile drawer/bar, `SIGNAL LOST` recovery + optional YouTube Preview Fallback.
- **Extraction, Conversion & Upload Kit (`scripts/`):** `extract_audio.py`, `convert_m4a.py` (parallel `128k` AAC `+faststart` local converter), `r2-cors.json`, `upload_r2.ps1`, `upload_r2.sh`.
- **AI & Maintainer Guide:** See [`AGENTS.md`](AGENTS.md) for architecture, invariants, and operational gotchas discovered during extraction, R2 upload, and Pages deployment.
- **Verified locally & remotely:**
  - `npm run typecheck` (`tsc --noEmit`) — passed
  - `npm test` (`vitest run`) — `2` files, `15/15` tests passed (jsdom mocks)
  - `npm run build` (`tsc --noEmit && vite build` + `PWA v2.0.0`) — passed, generated `dist/`
  - Live `https://gta-vi-radio.pages.dev` & R2 Range checks — HTTP `200`, `X-Content-Type-Options: nosniff`, `manifest.webmanifest` `200`, R2 `206 Partial Content` + `Access-Control-Allow-Origin: *` (`audio/ogg; codecs=opus` & `audio/mp4`).

---

## What Was Built

### 1. Curated 25-Station Dataset
- **[`src/types/radio.ts`](src/types/radio.ts)** — TypeScript contracts (`RadioStation`, `PlaybackStatus`, `ActiveSourceMode`, `AudioSourceConfig`).
- **[`src/data/stations.ts`](src/data/stations.ts)** & **[`src/data/stations.json`](src/data/stations.json)** — All 25 YouTube stations verified via YouTube's no-API-key oEmbed endpoint (`25/25` resolved), assigned unique IDs (`01`–`25`), ASCII slugs (`01-radio-on-u` to `25-circoloco-records-radio`), FM frequencies (`87.9 FM`–`107.7 FM`), genres, taglines, neon color palettes, `ffprobe`-measured `estimatedDurationSec`, and `.opus` / `.m4a` filenames.

### 2. Static Audio Engine & Live 24/7 Sync
- **[`src/audio/useRadioEngine.ts`](src/audio/useRadioEngine.ts)** — Streams static `.opus` (primary) with automatic `.m4a` fallback (for universal iOS Safari/AAC support) from `VITE_AUDIO_BASE_URL` or runtime `localStorage` config. Includes dual-`<audio>` CORS-safe Web Audio routing (if a storage bucket lacks CORS headers, it automatically retries without `crossOrigin` so audio never mutes), Favorites & volume persistence, resilient `SIGNAL LOST` handling, and an optional YouTube preview fallback.
- **[`src/audio/liveSync.ts`](src/audio/liveSync.ts)** — Calculates live broadcast offsets (`Math.floor(Date.now() / 1000) % duration`) so tuning between stations feels like live 24/7 radio, plus a `00:00` mode toggle.
- **[`src/audio/staticSfx.ts`](src/audio/staticSfx.ts)** — Synthesizes a 150ms Web Audio API white-noise FM static burst on station change and unlocks mobile audio on first tap.
- **[`src/audio/mediaSession.ts`](src/audio/mediaSession.ts)** — Populates `navigator.mediaSession` with station artwork, frequency, genre, and lock-screen Play / Pause / Previous / Next / Seek controls for mobile background playback.
- **[`src/audio/youtubeFallback.ts`](src/audio/youtubeFallback.ts)** — Lazy-loaded hidden YouTube IFrame API controller used **only** when static audio files are not hosted yet and **YouTube Preview Fallback** is explicitly enabled by the listener.

### 3. GTA VI / Vice City Neon UI & PWA
- **[`src/App.tsx`](src/App.tsx)** & **[`src/index.css`](src/index.css)** — Vice City glassmorphic dark theme with dynamic per-station neon glow and global keyboard shortcuts (`←`/`→` tune, `Space` play/pause, `↑`/`↓` volume, `M` mute, `F` favorite, `L` live sync).
- **[`src/components/PowerOnOverlay.tsx`](src/components/PowerOnOverlay.tsx)** — `"POWER ON // TUNE IN"` launch screen unlocking browser & mobile audio cleanly on first tap.
- **[`src/components/RadioWheel.tsx`](src/components/RadioWheel.tsx)** — Desktop 360° interactive circular Radio Wheel with 25 SVG radial segments, mouse-wheel/drag/click tuning, favorite stars, and center `"NOW TUNED"` hub.
- **[`src/components/NowTunedHud.tsx`](src/components/NowTunedHud.tsx)** — Artwork card, seekable scrub bar, `LIVE 24/7` vs `00:00 MODE` toggle, transport & volume controls, and `SIGNAL LOST` recovery actions.
- **[`src/components/Visualizer.tsx`](src/components/Visualizer.tsx)** — HiDPI canvas spectrum visualizer powered by Web Audio `AnalyserNode` (with smooth harmonic fallback when CORS or preview fallback is active).
- **[`src/components/MobileStationBar.tsx`](src/components/MobileStationBar.tsx)** — Mobile horizontal carousel, Favorites filter, expandable 25-station drawer, and sticky bottom mini-player.
- **[`src/components/AudioSourceModal.tsx`](src/components/AudioSourceModal.tsx)** — In-app setup modal to set your Cloudflare R2 / Archive.org base URL at runtime or enable YouTube Preview Fallback.
- **[`vite.config.ts`](vite.config.ts)**, **[`public/icons/`](public/icons/)**, **[`public/_headers`](public/_headers)**, **[`public/_redirects`](public/_redirects)** — Installable PWA (`vite-plugin-pwa`, keeping external audio streams `NetworkOnly` so they don't fill browser cache) and Cloudflare Pages routing/caching headers.

### 4. Extraction, Conversion, Upload & QA Verification
- **[`scripts/extract_audio.py`](scripts/extract_audio.py)** — Extracts YouTube stations into `.opus` / `.m4a` files and updates `estimatedDurationSec` in `src/data/stations.json`.
- **[`scripts/convert_m4a.py`](scripts/convert_m4a.py)** — Parallel local `.opus` -> `.m4a` (`128 kbps` AAC, `-movflags +faststart`) converter that cuts YouTube requests in half and keeps all 50 files (`7.77 GB`) under R2's 10 GB free tier.
- **[`scripts/r2-cors.json`](scripts/r2-cors.json)**, **[`scripts/upload_r2.ps1`](scripts/upload_r2.ps1)**, **[`scripts/upload_r2.sh`](scripts/upload_r2.sh)** — Upload helpers for Cloudflare R2 (`wrangler` / `rclone`) and Internet Archive (`ia`).
- **Guides & Tests:** [`AGENTS.md`](AGENTS.md), [`DEPLOYMENT.md`](DEPLOYMENT.md), [`src/audio/__tests__/audioEngine.test.ts`](src/audio/__tests__/audioEngine.test.ts) & [`src/__tests__/stationsAndUi.test.tsx`](src/__tests__/stationsAndUi.test.tsx) (`15/15` passing via `npm test`).

---

## Local Development

```bash
npm install
npm run dev        # Start local dev server
npm run typecheck  # TypeScript strict check
npm test           # Run Vitest unit & UI smoke tests (15 tests)
npm run build      # Build production PWA into dist/
```

---

## Re-Extracting, Uploading & Redeploying (Maintenance Guide)

If you add or update stations in `src/data/stations.json`, follow this tested workflow (see [`AGENTS.md`](AGENTS.md) for full details):

### Step 1 — Extract Audio Files
Prerequisites: **Python 3.9+**, **`yt-dlp[default]`** (includes `yt-dlp-ejs` for YouTube JS challenges), **Node.js** (`--js-runtimes node`), and **`ffmpeg`** / **`ffprobe`**:
```powershell
# Windows quick install
pip install -U "yt-dlp[default]"
winget install Gyan.FFmpeg
```
Recommended two-step extraction (halves YouTube requests and keeps total size under R2's `10 GB` free tier):
```powershell
# 1. Export cookies from a signed-in Incognito YouTube tab (close Incognito without logging out)
python scripts/extract_audio.py --format opus --skip-existing --cookies "$env:USERPROFILE\Downloads\cookies.txt"

# 2. Convert .opus -> faststart 128k .m4a locally in parallel (zero YouTube requests)
python scripts/convert_m4a.py --workers 4
```
> Tips:
> - On Windows, Chrome locks its cookie database (`Could not copy Chrome cookie database`), so exporting a Netscape `cookies.txt` file outside the repo (or matching `*cookies*.txt`, gitignored) is much more reliable than `--cookies-from-browser chrome`.
> - In Command Prompt (`cmd.exe`), use `%USERPROFILE%\Downloads\cookies.txt` instead of `$env:USERPROFILE\Downloads\cookies.txt`.
> - Use `--only 01,14` to re-extract specific stations.

### Step 2 — Upload Audio to Cloudflare R2 ($0/month · 10 GB Free)
1. Ensure bucket `gta-vi-radio` has public `r2.dev` access and CORS (`scripts/r2-cors.json`) applied.
2. Upload `.opus` (`audio/ogg; codecs=opus`) and `.m4a` (`audio/mp4`) under `audio/` with `Cache-Control: public, max-age=31536000, immutable`.
   > **Important (>300 MiB files):** Stations `02`, `14`, `19`, and `21` include files between `305 MB` and `342 MB`, which exceed R2's 300 MiB single-PUT limit (`wrangler r2 object put`). Use **S3 multipart upload** (`rclone` via `.\scripts\upload_r2.ps1 -Provider rclone -Bucket r2:gta-vi-radio -Prefix audio` or an S3 SDK like `boto3` against `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`).
3. Live audio base URL:
   `https://pub-af19efe0f62b4636bc94ef75b727b110.r2.dev/audio`

### Step 3 — Rebuild & Redeploy Frontend to Cloudflare Pages ($0/month)
```powershell
# Reads VITE_AUDIO_BASE_URL from .env (or set $env:VITE_AUDIO_BASE_URL)
npm run typecheck
npm test
npm run build

# Install Wrangler globally once, authenticate, and deploy dist/
npm install -g wrangler
wrangler login
wrangler pages deploy dist --project-name gta-vi-radio
```
*(Or connect this GitHub repo in **Cloudflare Dashboard → Workers & Pages** with build command `npm run build`, output directory `dist`, and `VITE_AUDIO_BASE_URL=https://pub-af19efe0f62b4636bc94ef75b727b110.r2.dev/audio`.)*

> **Note:** Listeners can also test any custom R2 / Archive.org URL or toggle **YouTube Preview Fallback** at runtime via the **Audio Source / R2 Setup** modal in the header.

---

See [`DEPLOYMENT.md`](DEPLOYMENT.md) for deployment details and [`AGENTS.md`](AGENTS.md) for AI/developer architecture notes.
