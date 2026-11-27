# VICE CITY FM — Free Deployment Guide ($0/month)

Host all **25 GTA VI Radio Stations** as a fast, audio-only Progressive Web App (PWA) for **$0/month** using **Cloudflare Pages** (frontend) + **Cloudflare R2** or **Internet Archive** (static `.opus` & `.m4a` audio streams).

---

## Step 1: Extract the 25 High-Quality Audio Files

The frontend streams static `.opus` (primary for desktop/Android) and `.m4a` (universal iOS Safari fallback) audio files directly over HTTP Range requests.

### Prerequisites
- **Python 3.9+**
- **`yt-dlp`** (`winget install yt-dlp.yt-dlp`, `brew install yt-dlp`, or `pip install -U yt-dlp`)
- **`ffmpeg` & `ffprobe`** (`winget install Gyan.FFmpeg`, `brew install ffmpeg`, or `sudo apt install ffmpeg`)

### Run the Extractor
From the repository root (`gta-vi-radio/`):

```bash
python scripts/extract_audio.py
```

This downloads all 25 stations into `scripts/output_audio/` (50 files total: `01-radio-on-u.opus` + `01-radio-on-u.m4a`, etc.) and updates `estimatedDurationSec` in `src/data/stations.json`.

Useful flags:
- `--dry-run` — Preview the exact `yt-dlp` commands without downloading
- `--only 01,14,21` — Extract specific station IDs or slugs
- `--skip-existing` — Resume an interrupted batch without re-downloading completed files
- `--format opus|m4a|both` — Extract a single format or both (default: `both`)

---

## Step 2: Host Audio Files for Free

Choose either **Cloudflare R2** (fastest CDN + Range seeking) or **Internet Archive** (zero-config alternative).

### Option A: Cloudflare R2 (10 GB Free Storage · $0 Unlimited Egress)

1. In the **Cloudflare Dashboard → R2 Object Storage**, create a bucket named `gta-vi-radio`.
2. In the bucket **Settings → Public Access**, enable the **`r2.dev` subdomain** (or attach a custom domain) and copy the public URL (e.g. `https://pub-xxxxxxxxxxxxxxxx.r2.dev`).
3. Apply CORS (`scripts/r2-cors.json`) so Web Audio API FFT spectrum visualization and `Range` requests work cleanly, then upload all `.opus` and `.m4a` files with proper `Content-Type` and immutable `Cache-Control` headers:

**Windows (PowerShell):**
```powershell
npm install -g wrangler
wrangler login
.\scripts\upload_r2.ps1 -Provider wrangler -Bucket gta-vi-radio -Prefix audio -ApplyCors
```

**macOS / Linux:**
```bash
npm install -g wrangler
wrangler login
chmod +x scripts/upload_r2.sh
./scripts/upload_r2.sh --provider wrangler --bucket gta-vi-radio --prefix audio --apply-cors
```

*(You can also pass `-Provider rclone` / `--provider rclone` if you prefer `rclone` for parallel uploads.)*

Your `VITE_AUDIO_BASE_URL` will be:
```text
https://pub-xxxxxxxxxxxxxxxx.r2.dev/audio
```

### Option B: Internet Archive (`ia upload`)

1. Install and authenticate the Internet Archive CLI:
   ```bash
   pip install internetarchive
   ia configure
   ```
2. Upload the extracted files using the included script (or `ia upload` directly):

   **Windows (PowerShell):**
   ```powershell
   .\scripts\upload_r2.ps1 -Provider ia -Bucket gta-vi-radio-stations
   ```

   **macOS / Linux:**
   ```bash
   ./scripts/upload_r2.sh --provider ia --bucket gta-vi-radio-stations
   ```

Your `VITE_AUDIO_BASE_URL` will be:
```text
https://archive.org/download/gta-vi-radio-stations
```

---

## Step 3: Deploy the Frontend to Cloudflare Pages (Free)

Cloudflare Pages includes **unlimited sites, unlimited bandwidth, automatic HTTPS, and global edge caching** on the Free plan.

### Option 1: Git Integration (Recommended)
1. Push this repository to GitHub or GitLab.
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, select your repository.
3. Configure the build settings:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Under **Settings → Environment variables**, add:
   - `VITE_AUDIO_BASE_URL` = `https://pub-xxxxxxxxxxxxxxxx.r2.dev/audio` *(or your Archive.org URL; see `.env.example`)*
5. Click **Save and Deploy**.

### Option 2: Direct CLI Deploy (`wrangler`)
```bash
# Set your audio base URL for the build
# PowerShell: $env:VITE_AUDIO_BASE_URL="https://pub-xxxxxxxxxxxxxxxx.r2.dev/audio"
# Bash:       export VITE_AUDIO_BASE_URL="https://pub-xxxxxxxxxxxxxxxx.r2.dev/audio"

npm ci
npm run build
npx wrangler pages deploy dist --project-name gta-vi-radio
```

### Included Production Configs
- **`public/_redirects`** — SPA routing fallback (`/* /index.html 200`).
- **`public/_headers`** — Security headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), immutable caching for `/assets/*` and `/icons/*`, and `no-cache` for `/sw.js` and `/manifest.webmanifest`.
- **PWA (`vite-plugin-pwa`)** — Generates `dist/manifest.webmanifest` and `dist/sw.js` (`autoUpdate`), caching only the app shell and station artwork while keeping external `.opus` / `.m4a` streams `NetworkOnly`.
- **Runtime Override** — Listeners can also switch or test any custom audio base URL at runtime via the **Audio Source / R2 Setup** button in the top header.
