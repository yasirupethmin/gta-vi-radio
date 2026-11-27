# VICE CITY FM — GTA VI Radio (25 Stations · $0 Hosting)

A 100% free, zero-backend **GTA VI Radio** audio-streaming Progressive Web App (PWA) featuring all **25 curated stations**, a Vice City neon circular Radio Wheel, 24/7 live broadcast timestamp sync, synthesized FM tuning static, native lock-screen controls, and a self-hosted static audio kit for **Cloudflare R2 / Internet Archive** + **Cloudflare Pages**.

---

## Current Status: What Was Done & Verified

- **All 25 YouTube stations curated (`25/25` via oEmbed)** in `src/data/stations.ts` & `src/data/stations.json` (which `stations.ts` imports directly so duration updates flow into builds).
- **Full static-audio engine & Vice City UI built** (`.opus` -> `.m4a` fallback, CORS-safe Web Audio `AnalyserNode`, 150ms static SFX, 24/7 live timestamp sync, Media Session API, 25-station desktop Radio Wheel, mobile drawer/bar, `SIGNAL LOST` recovery + optional YouTube Preview Fallback).
- **Extraction & upload kit created** in `scripts/` (`extract_audio.py`, `r2-cors.json`, `upload_r2.ps1`, `upload_r2.sh`).
- **PWA & Cloudflare Pages config built** (`vite.config.ts` with `vite-plugin-pwa`, SVG/PNG icons, `public/_headers`, `public/_redirects`, `.env.example`, `DEPLOYMENT.md`).
- **Verified locally:**
  - `npm run typecheck` (`tsc --noEmit`) — passed
  - `npm test` (`vitest run`) — 2 files, 15/15 tests passed (jsdom mocks)
  - `npm run build` (`vite build` + `PWA v2.0.0`) — passed, generated `dist/`
  - Live `vite preview` browser check — confirmed Power On ignition, Radio Wheel tuning (`Station 21: Vice City FM`), live 24/7 offset, `SIGNAL LOST` state, and `R2 Setup` modal.
- **Not yet run remotely:** `yt-dlp` extraction hit YouTube's anti-bot gate on the cloud host IP (`Sign in to confirm you're not a bot`), and Cloudflare R2 / Pages deployment awaits your Cloudflare account login/token.

---

## What Was Built

### 1. Curated 25-Station Dataset
- **[`src/types/radio.ts`](src/types/radio.ts)** — TypeScript contracts (`RadioStation`, `PlaybackStatus`, `ActiveSourceMode`, `AudioSourceConfig`).
- **[`src/data/stations.ts`](src/data/stations.ts)** & **[`src/data/stations.json`](src/data/stations.json)** — All 25 YouTube stations verified via YouTube's no-API-key oEmbed endpoint (`25/25` resolved), assigned unique IDs (`01`–`25`), ASCII slugs (`01-radio-on-u` to `25-circoloco-records-radio`), FM frequencies (`87.9 FM`–`107.7 FM`), genres, taglines, neon color palettes, and `.opus` / `.m4a` filenames.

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

### 4. Extraction, Upload & QA Verification
- **[`scripts/extract_audio.py`](scripts/extract_audio.py)** — Extracts all 25 YouTube stations into high-quality `.opus` + `.m4a` files and updates `estimatedDurationSec` in `src/data/stations.json`.
- **[`scripts/r2-cors.json`](scripts/r2-cors.json)**, **[`scripts/upload_r2.ps1`](scripts/upload_r2.ps1)**, **[`scripts/upload_r2.sh`](scripts/upload_r2.sh)** — Upload helpers for Cloudflare R2 (`wrangler` / `rclone`) and Internet Archive (`ia`).
- **Tests:** [`src/audio/__tests__/audioEngine.test.ts`](src/audio/__tests__/audioEngine.test.ts) & [`src/__tests__/stationsAndUi.test.tsx`](src/__tests__/stationsAndUi.test.tsx) (`15/15` passing via `npm test`).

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

## Everything You Need To Do Next (Step-by-Step)

Because YouTube blocks unauthenticated `yt-dlp` downloads from datacenter/cloud IPs (`Sign in to confirm you're not a bot`) and Cloudflare/GitHub credentials are local to your account, run these steps from your own computer:

### Step 1 — Extract the 25 Audio Files on Your PC
Prerequisites: **Python 3.9+**, **`yt-dlp`**, and **`ffmpeg`** / **`ffprobe`**:
```powershell
# Windows quick install
winget install yt-dlp.yt-dlp
winget install Gyan.FFmpeg
```
Then run the extractor from inside `gta-vi-radio/`:
```bash
python scripts/extract_audio.py
```
This downloads 50 static audio files (`.opus` + `.m4a` for all 25 stations) into `scripts/output_audio/` and updates exact track durations in `src/data/stations.json` (automatically picked up by `src/data/stations.ts` on the next build).
> Tips:
> - `extract_audio.py` automatically passes `--js-runtimes node` when Node.js is on your `PATH`.
> - If YouTube asks to verify sign-in, pass `--cookies-from-browser chrome` (or `edge` / `firefox`) or `--cookies path/to/cookies.txt`.
> - Use `--skip-existing` to resume an interrupted batch, or `--only 01,14` to test specific stations first.

### Step 2 — Upload Audio for Free ($0/month)

#### Option A: Cloudflare R2 (10 GB Free · $0 Unlimited Egress)
1. In **Cloudflare Dashboard → R2 Object Storage**, create a bucket named `gta-vi-radio`.
2. In bucket **Settings → Public Access**, enable the **`r2.dev` subdomain** (e.g. `https://pub-xxxxxxxxxxxxxxxx.r2.dev`).
3. Apply CORS and upload all `.opus` and `.m4a` files:
   ```powershell
   npm install -g wrangler
   wrangler login
   .\scripts\upload_r2.ps1 -Provider wrangler -Bucket gta-vi-radio -Prefix audio -ApplyCors
   ```
   *(On macOS/Linux, run `chmod +x scripts/upload_r2.sh && ./scripts/upload_r2.sh --provider wrangler --bucket gta-vi-radio --prefix audio --apply-cors`.)*
4. Your audio base URL will be:
   `https://pub-xxxxxxxxxxxxxxxx.r2.dev/audio`

#### Option B: Internet Archive (`ia`)
```bash
pip install internetarchive
ia configure
./scripts/upload_r2.sh --provider ia --bucket gta-vi-radio-stations
```
Your audio base URL will be `https://archive.org/download/gta-vi-radio-stations`.

### Step 3 — Deploy the Frontend to Cloudflare Pages ($0/month)

#### Option A: Connect This GitHub Repo in Cloudflare Dashboard (Recommended)
1. Go to **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Select this repository.
3. Build settings:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Add environment variable:
   - `VITE_AUDIO_BASE_URL` = `https://pub-xxxxxxxxxxxxxxxx.r2.dev/audio` *(see `.env.example`)*
5. Click **Save and Deploy**.

#### Option B: Direct CLI Deploy
```powershell
$env:VITE_AUDIO_BASE_URL = "https://pub-xxxxxxxxxxxxxxxx.r2.dev/audio"
npm ci
npm run build
npx wrangler pages deploy dist --project-name gta-vi-radio
```

> **Note:** Even before uploading audio files to R2, you can open the live site, click **Audio Source / R2 Setup** (or the `SIGNAL LOST` banner), and toggle **YouTube Preview Fallback** to test all 25 stations immediately—or paste your R2 / Archive.org URL there at runtime without rebuilding.

---

See [`DEPLOYMENT.md`](DEPLOYMENT.md) for the full deployment reference.
