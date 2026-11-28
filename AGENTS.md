# AGENTS.md — Vice City FM (GTA VI Radio)

Guide for AI coding agents and human maintainers working on this repository.

## Project Overview

- **App:** `VICE CITY FM — GTA VI Radio` (`gta-vi-radio`), a zero-backend, audio-only Progressive Web App (PWA) streaming all **25 curated GTA VI radio stations** with a searchable station & song/artist directory, live Now Playing song display (`890` tracklist entries / `794` identified songs), expandable seekable tracklists, interactive FM frequency tuner scale, 24/7 deterministic broadcast sync, sleep timer, synthesized 150 ms FM tuning static, lock-screen Media Session controls, and a canvas spectrum visualizer.
- **Repository:** `https://github.com/yasirupethmin/gta-vi-radio.git` (`main` branch).
- **Live Frontend (Cloudflare Pages):** `https://gta-vi-radio.pages.dev` (project name: `gta-vi-radio`, production branch: `main`).
- **Live Audio CDN (Cloudflare R2):** Bucket `gta-vi-radio` (`ENAM`), public base URL `https://pub-af19efe0f62b4636bc94ef75b727b110.r2.dev/audio` (`50` static files: `25` `.opus` + `25` `.m4a`, `7.77 GB` total — within R2's 10 GB free tier).
- **Zero-Backend Rule:** Do not introduce a server or proxy. All audio streams directly from static object storage via HTTP `Range` requests (with an optional listener-toggled YouTube IFrame preview fallback).

---

## Repository Map

| Path | Purpose |
| --- | --- |
| `index.html` | Document entry, `#07050d` theme color, PWA icons, and Open Graph metadata. |
| `src/index.css` | Tailwind v4 theme variables, `.vice-card` / `.vice-surface` dark glass utilities, sliders, and subtle equalizer animations. |
| `src/App.tsx` | App shell, `?station=<id\|slug>` deep-linking, `beforeinstallprompt` PWA capture, sleep timer countdown, mobile `IntersectionObserver`, and global keyboard shortcuts (`←`/`→`, `↑`/`↓`, `Space`, `M`, `F`, `L`, `R`, `T`, `/`, `?`). |
| `src/types/radio.ts` | TypeScript contracts (`RadioStation`, `StationTrack`, `TrackEntryKind`, `PlaybackStatus`, `ActiveSourceMode`, `AudioSourceConfig`). |
| `src/data/stations.json` | **Single source of truth** for all 25 stations (`id`, `slug`, `youtubeId`, `youtubeUrl`, `frequency`, neon colors, `estimatedDurationSec`, `audioSources`). All 25 durations were measured from extracted audio via `ffprobe`. |
| `src/data/stations.ts` | Imports `stations.json` directly (`STATIONS`, `getStationById`) so duration updates flow straight into builds. |
| `src/data/tracklists.json` | Timestamped track/segment entries (`890` entries across all `25` stations) keyed by station ID. |
| `src/data/tracklists.ts` | Binary-search live track lookup (`getActiveTimelineEntry`, `getIdentifiedNowPlayingTrack`) and cross-station song/artist search (`searchTracksAcrossStations`). |
| `src/data/stationHelpers.ts` | Genre category grouping (`Pop & 80s`, `Hip-Hop & R&B`, `Rock, Metal & Country`, `Global & Club`, `Jazz, Blues & Talk`), frequency parsing, and compact duration/track helpers. |
| `src/audio/useRadioEngine.ts` | Core playback hook: `.opus` primary with `.m4a` fallback, CORS-safe Web Audio `AnalyserNode` (automatically retries without `crossOrigin` if storage lacks CORS so audio never mutes), live `activeTimelineEntry` / `nowPlayingTrack` state, track-level `selectStation(..., { startTimeSec })` seeking, `localStorage` persistence (`gta_vi_radio_*`), `SIGNAL LOST` state, and YouTube fallback hookup. |
| `src/audio/liveSync.ts` | Deterministic 24/7 offset (`Math.floor(timestampMs / 1000) % durationSec`), time formatting, and audio URL builders (`normalizeAudioBaseUrl`, `buildStationAudioUrls`). |
| `src/audio/staticSfx.ts` | 150 ms Web Audio API white-noise static burst on station switch + mobile audio unlock. |
| `src/audio/mediaSession.ts` | Lock-screen / media-key metadata (showing active song/artist when identified) and controls via `navigator.mediaSession`. |
| `src/audio/youtubeFallback.ts` | Lazy-loaded hidden YouTube IFrame API controller used only when enabled by the user. |
| `src/components/` | `PowerOnOverlay`, `HeaderBar`, `NowPlayingDeck`, `StationTracklist`, `FmTunerScale`, `Visualizer`, `StationDirectory`, `MobileMiniPlayer`, `AudioSourceModal`, `ShortcutsModal`, `StationArtwork`. |
| `src/__tests__/stationsAndUi.test.tsx` | Dataset integrity (`25` stations, `890` tracklist entries), `liveSync` helpers, track search, and UI smoke/interaction tests (8 tests). |
| `src/audio/__tests__/audioEngine.test.ts` | Unit tests for `liveSync`, `staticSfx`, `mediaSession`, and `useRadioEngine` (11 tests). |
| `public/_headers` | Cloudflare Pages security headers, immutable caching for `/assets/*` & `/icons/*`, `no-cache` for `/sw.js` & `/manifest.webmanifest`. |
| `public/_redirects` | Cloudflare Pages SPA fallback (`/* /index.html 200`). |
| `vite.config.ts` | Vite + Tailwind v4 + Vitest (`jsdom`) + `vite-plugin-pwa` config. Keeps `.opus`/`.m4a` streams `NetworkOnly` in Workbox so large streams never fill browser cache. |
| `scripts/extract_audio.py` | `yt-dlp` + `ffmpeg` station extractor; updates `estimatedDurationSec` in `src/data/stations.json`. |
| `scripts/convert_m4a.py` | Fast parallel `.opus` -> `.m4a` (`128 kbps` AAC, `+faststart`) local converter; keeps total 50-file library under R2's 10 GB free tier without doubling YouTube requests. |
| `scripts/upload_r2.ps1` / `.sh` | Static audio uploaders for Cloudflare R2 (`wrangler` / `rclone`) and Internet Archive (`ia`). |
| `scripts/r2-cors.json` | Bucket CORS rules allowing `GET`/`HEAD` + `Range`/`If-Range` and exposing `Accept-Ranges`, `Content-Length`, `Content-Range`. |

---

## Standard Verification Commands

Run from repo root (`c:\gta vi`):

```powershell
npm run typecheck   # tsc --noEmit
npm test            # vitest run (2 test files, 19 tests)
npm run build       # tsc --noEmit && vite build + PWA service worker generation into dist/
```

Local `.env` (gitignored) sets `VITE_AUDIO_BASE_URL=https://pub-af19efe0f62b4636bc94ef75b727b110.r2.dev/audio` so `npm run dev`, `npm run preview`, and `npm run build` target the live R2 bucket automatically.

---

## Critical Operational Knowledge & Gotchas

### 1. Station Data & Durations
- Always edit `src/data/stations.json` (not `stations.ts`).
- `liveSync.ts` computes live broadcast offsets modulo `estimatedDurationSec`; keeping exact `ffprobe`-measured durations in `stations.json` keeps live sync accurate across listeners.

### 2. YouTube Extraction (`scripts/extract_audio.py`)
- **Requires `yt-dlp[default]`** (specifically `yt-dlp-ejs`) plus **`node`** (`--js-runtimes node` is passed automatically) and **`ffmpeg` / `ffprobe`**. Installing bare `yt-dlp` without `[default]` fails YouTube JS challenge solving (`n challenge solving failed` / `Only images are available`).
- **Windows Chrome Cookies:** `--cookies-from-browser chrome` fails on Windows when Chrome is running or uses App-Bound Encryption (`ERROR: Could not copy Chrome cookie database`). Export Netscape cookies from an Incognito/Private YouTube session (then close the Incognito window without clicking Sign Out) to a file **outside** git (or matching `*cookies*.txt`, which is gitignored).
- **Shell Path Syntax:** In PowerShell use `"$env:USERPROFILE\Downloads\cookies.txt"`; in `cmd.exe` use `"%USERPROFILE%\Downloads\cookies.txt"`.
- **Two-Step Workflow (Recommended):** `yt-dlp` writes back to the `--cookies` file and YouTube rate-limits rapid multi-download sessions. Download `.opus` only first (`--format opus --skip-existing`), then generate `.m4a` locally using `scripts/convert_m4a.py` (`128k` AAC + `movflags +faststart`). This halves YouTube requests and keeps all 50 files at `7.77 GB` (under R2's `10 GB` free tier), whereas `--audio-quality 0` M4A transcodes push the total past `11 GB`.

### 3. Cloudflare R2 Uploads (>300 MiB Files)
- Several station files exceed Cloudflare R2's 300 MiB single-PUT API limit:
  - `02-stockyard-fm.m4a` (`305.7 MB`)
  - `14-flash-fm.opus` (`317.2 MB`) & `14-flash-fm.m4a` (`319.4 MB`)
  - `19-honey-fm.m4a` (`305.2 MB`)
  - `21-vice-city-fm.opus` (`336.5 MB`) & `21-vice-city-fm.m4a` (`341.6 MB`)
- `wrangler r2 object put` (single-PUT) can fail on objects >300 MiB. Use **S3 multipart upload** (`rclone` or an S3 SDK such as `boto3` against `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`) with `Content-Type` (`audio/ogg; codecs=opus` or `audio/mp4`) and `Cache-Control: public, max-age=31536000, immutable`.
- Never remove `scripts/r2-cors.json` rules from the bucket: `Visualizer.tsx` relies on CORS-enabled `AnalyserNode` reads (though `useRadioEngine.ts` falls back to non-CORS `<audio>` playback if CORS is missing).

### 4. Cloudflare Pages Deployment
- Deploy with globally installed Wrangler (`npm install -g wrangler`, `wrangler login`, `wrangler pages deploy dist --project-name gta-vi-radio`).
- If an interrupted `npx wrangler` run leaves a broken `_npx` cache (`Cannot find module './datasets/datasets.js'`), delete the corrupted folder under `npm-cache\_npx` and use global `wrangler`.
- Cloudflare's raw Pages asset upload endpoint (`/pages/assets/check-missing` / `/pages/assets/upload`) can reject follow-up `upload-token` JWTs with `403 code 8000013: Authorization failed`; `wrangler pages deploy` (or Pages Git integration) handles incremental uploads reliably.
- Keep `vite.config.ts` Workbox rule `NetworkOnly` for `\.(?:opus|m4a|mp3|ogg|aac)$` intact so multi-hundred-MB station files are never buffered into the Service Worker cache.

### 5. Tracklists & Now Playing Rules
- `src/data/tracklists.json` is kept separate from `src/data/stations.json` so `scripts/extract_audio.py` duration updates do not alter tracklist data.
- `getIdentifiedNowPlayingTrack` (`src/data/tracklists.ts`) returns `null` for `intro`, `segment` (`Broadcast Part N`), and `placeholder` (`Track N`) entries so only identified `Song - Artist` tracks appear in the Now Playing banner, `MobileMiniPlayer`, and `MediaSession` metadata.
- `StationDirectory.tsx` renders **Matching Songs & Artists** outside `<div role="listbox" aria-label="Radio station channels">` so station channel option queries remain isolated, and clicking a matched track disables Live Sync and seeks directly to `track.startTimeSec`.
