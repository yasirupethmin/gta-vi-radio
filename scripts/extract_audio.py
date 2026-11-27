#!/usr/bin/env python3
"""
Self-Extraction Kit for GTA VI Radio (Vice City FM)
---------------------------------------------------
Downloads all 25 radio stations from YouTube as highest-quality static audio
files (.opus for desktop/Android + .m4a AAC for universal iOS Safari fallback)
using `yt-dlp` + `ffmpeg`, and updates `estimatedDurationSec` in
`src/data/stations.json`.

Usage examples:
  python scripts/extract_audio.py
  python scripts/extract_audio.py --only 01,14,21 --skip-existing
  python scripts/extract_audio.py --format opus
  python scripts/extract_audio.py --dry-run
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any


SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = SCRIPT_DIR.parent
STATIONS_JSON_PATH = PROJECT_ROOT / "src" / "data" / "stations.json"
DEFAULT_OUTPUT_DIR = SCRIPT_DIR / "output_audio"


def check_dependencies(require_ffmpeg: bool = True) -> tuple[str | None, str | None, str | None]:
    """Locate yt-dlp, ffmpeg, and ffprobe on PATH."""
    yt_dlp = shutil.which("yt-dlp")
    ffmpeg = shutil.which("ffmpeg")
    ffprobe = shutil.which("ffprobe")

    if not yt_dlp:
        print("[!] 'yt-dlp' was not found on your PATH.")
        print("    Install it first:")
        print("      - Windows: winget install yt-dlp.yt-dlp  (or: pip install -U yt-dlp)")
        print("      - macOS:   brew install yt-dlp")
        print("      - Linux:   pip install -U yt-dlp")
        return None, ffmpeg, ffprobe

    if require_ffmpeg and not ffmpeg:
        print("[!] 'ffmpeg' was not found on your PATH (required by yt-dlp for audio extraction).")
        print("    Install it first:")
        print("      - Windows: winget install Gyan.FFmpeg")
        print("      - macOS:   brew install ffmpeg")
        print("      - Linux:   sudo apt install ffmpeg")
        return yt_dlp, None, ffprobe

    return yt_dlp, ffmpeg, ffprobe


def probe_duration_ffprobe(ffprobe_bin: str | None, file_path: Path) -> int | None:
    """Read exact audio duration in seconds from a local file via ffprobe."""
    if not ffprobe_bin or not file_path.exists():
        return None

    try:
        result = subprocess.run(
            [
                ffprobe_bin,
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(file_path),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        if result.returncode == 0 and result.stdout.strip():
            seconds = float(result.stdout.strip())
            if seconds > 0:
                return int(round(seconds))
    except OSError:
        pass
    return None


def probe_duration_ytdlp(
    yt_dlp_bin: str,
    youtube_url: str,
    extra_args: list[str] | None = None,
) -> int | None:
    """Query video duration in seconds via `yt-dlp --dump-json`."""
    try:
        cmd = [yt_dlp_bin, "--dump-json", "--no-playlist"]
        if extra_args:
            cmd.extend(extra_args)
        cmd.append(youtube_url)
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            check=False,
        )
        if result.returncode == 0 and result.stdout.strip():
            # yt-dlp prints one JSON object per line
            first_line = result.stdout.strip().splitlines()[0]
            meta = json.loads(first_line)
            dur = meta.get("duration")
            if isinstance(dur, (int, float)) and dur > 0:
                return int(round(dur))
    except (OSError, json.JSONDecodeError, IndexError, ValueError):
        pass
    return None


def format_hhmmss(seconds: int) -> str:
    hours = seconds // 3600
    mins = (seconds % 3600) // 60
    secs = seconds % 60
    if hours > 0:
        return f"{hours:02d}:{mins:02d}:{secs:02d}"
    return f"{mins:02d}:{secs:02d}"


def extract_format(
    yt_dlp_bin: str,
    youtube_url: str,
    output_dir: Path,
    slug: str,
    audio_format: str,
    skip_existing: bool,
    dry_run: bool,
    extra_args: list[str] | None = None,
) -> tuple[bool, Path]:
    """Extract a single audio format (.opus or .m4a) into output_dir/{slug}.{ext}."""
    target_path = output_dir / f"{slug}.{audio_format}"

    if skip_existing and target_path.exists() and target_path.stat().st_size > 0:
        print(f"    [skip] {target_path.name} already exists")
        return True, target_path

    # Use output template without extension so yt-dlp produces {slug}.{audio_format}
    output_template = str(output_dir / f"{slug}.%(ext)s")
    cmd = [
        yt_dlp_bin,
        "--no-playlist",
        *(extra_args or []),
        "--format",
        "bestaudio/best",
        "--extract-audio",
        "--audio-format",
        audio_format,
        "--audio-quality",
        "0",
        "--no-keep-video",
        "--output",
        output_template,
        youtube_url,
    ]

    if dry_run:
        print(f"    [dry-run] {' '.join(cmd)}")
        return True, target_path

    print(f"    [dl] Extracting {target_path.name} ...")
    try:
        result = subprocess.run(cmd, check=False)
    except OSError as exc:
        print(f"    [error] Failed to run yt-dlp: {exc}")
        return False, target_path

    if result.returncode != 0:
        print(f"    [error] yt-dlp exited with code {result.returncode} for {target_path.name}")
        return False, target_path

    if not target_path.exists():
        print(f"    [warn] Expected output not found at {target_path}")
        return False, target_path

    size_mb = target_path.stat().st_size / (1024 * 1024)
    print(f"    [ok] Saved {target_path.name} ({size_mb:.1f} MB)")
    return True, target_path


def parse_only_filter(raw: str | None) -> set[str] | None:
    if not raw:
        return None
    tokens = set()
    for part in raw.split(","):
        cleaned = part.strip()
        if not cleaned:
            continue
        tokens.add(cleaned)
        if cleaned.isdigit():
            tokens.add(cleaned.zfill(2))
    return tokens or None


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Extract all 25 GTA VI Radio stations to Opus & M4A static audio files."
    )
    parser.add_argument(
        "--only",
        help="Comma-separated station IDs or slugs to process (e.g. --only 01,02,14)",
        default=None,
    )
    parser.add_argument(
        "--format",
        choices=("opus", "m4a", "both"),
        default="both",
        help="Audio format(s) to extract (default: both)",
    )
    parser.add_argument(
        "--skip-existing",
        action="store_true",
        help="Skip extraction if the target .opus/.m4a file already exists",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=DEFAULT_OUTPUT_DIR,
        help=f"Directory to write extracted audio files (default: {DEFAULT_OUTPUT_DIR})",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print yt-dlp commands without downloading anything",
    )
    parser.add_argument(
        "--cookies",
        type=Path,
        default=None,
        help="Path to a Netscape-format cookies.txt file for authenticated YouTube downloads",
    )
    parser.add_argument(
        "--cookies-from-browser",
        default=None,
        help="Browser name for yt-dlp --cookies-from-browser (e.g. chrome, edge, firefox)",
    )

    args = parser.parse_args()

    extra_ytdlp_args: list[str] = []
    if shutil.which("node"):
        extra_ytdlp_args.extend(["--js-runtimes", "node"])
    if args.cookies:
        extra_ytdlp_args.extend(["--cookies", str(args.cookies)])
    if args.cookies_from_browser:
        extra_ytdlp_args.extend(["--cookies-from-browser", args.cookies_from_browser])

    if not STATIONS_JSON_PATH.exists():
        print(f"[error] Stations file not found at {STATIONS_JSON_PATH}")
        return 1

    with STATIONS_JSON_PATH.open("r", encoding="utf-8") as fh:
        stations: list[dict[str, Any]] = json.load(fh)

    only_filter = parse_only_filter(args.only)
    selected = [
        s
        for s in stations
        if only_filter is None
        or s.get("id") in only_filter
        or str(s.get("stationNumber", "")) in only_filter
        or s.get("slug") in only_filter
    ]

    if not selected:
        print("[warn] No matching stations found for --only filter.")
        return 0

    if not args.dry_run:
        yt_dlp_bin, ffmpeg_bin, ffprobe_bin = check_dependencies(require_ffmpeg=True)
        if not yt_dlp_bin or not ffmpeg_bin:
            print("\nExiting cleanly — install the missing dependencies above and re-run.")
            return 0
    else:
        yt_dlp_bin = shutil.which("yt-dlp") or "yt-dlp"
        ffprobe_bin = shutil.which("ffprobe")

    args.output_dir.mkdir(parents=True, exist_ok=True)
    formats = ["opus", "m4a"] if args.format == "both" else [args.format]

    print(f"VICE CITY FM // Audio Extraction Kit")
    print(f"Stations selected: {len(selected)} / {len(stations)}")
    print(f"Formats:           {', '.join(formats)}")
    print(f"Output directory:  {args.output_dir}\n")

    updated_durations = 0
    failures = 0

    for idx, station in enumerate(selected, start=1):
        sid = station["id"]
        name = station["name"]
        slug = station["slug"]
        url = station["youtubeUrl"]
        print(f"[{idx}/{len(selected)}] {sid} — {name} ({station.get('frequency', '')})")

        produced_files: list[Path] = []
        for fmt in formats:
            ok, out_path = extract_format(
                yt_dlp_bin=yt_dlp_bin,
                youtube_url=url,
                output_dir=args.output_dir,
                slug=slug,
                audio_format=fmt,
                skip_existing=args.skip_existing,
                dry_run=args.dry_run,
                extra_args=extra_ytdlp_args,
            )
            if ok:
                produced_files.append(out_path)
            else:
                failures += 1

        if not args.dry_run:
            exact_duration: int | None = None
            for file_path in produced_files:
                exact_duration = probe_duration_ffprobe(ffprobe_bin, file_path)
                if exact_duration:
                    break

            if exact_duration is None:
                exact_duration = probe_duration_ytdlp(yt_dlp_bin, url, extra_ytdlp_args)

            if exact_duration and exact_duration > 0:
                prev_duration = station.get("estimatedDurationSec")
                station["estimatedDurationSec"] = exact_duration
                if prev_duration != exact_duration:
                    updated_durations += 1
                print(
                    f"    [duration] {exact_duration}s ({format_hhmmss(exact_duration)})"
                )
            else:
                print(
                    f"    [duration] Could not detect exact duration; keeping {station.get('estimatedDurationSec')}s"
                )

    if not args.dry_run and updated_durations > 0:
        with STATIONS_JSON_PATH.open("w", encoding="utf-8") as fh:
            json.dump(stations, fh, indent=2, ensure_ascii=False)
            fh.write("\n")
        print(
            f"\n[saved] Updated estimatedDurationSec for {updated_durations} station(s) in {STATIONS_JSON_PATH}"
        )
    elif not args.dry_run:
        print("\n[done] No duration changes needed in stations.json.")

    if failures > 0:
        print(f"[summary] Completed with {failures} extraction error(s).")
    else:
        print("[summary] All requested station extractions finished cleanly.")

    return 0


if __name__ == "__main__":
    sys.exit(main())
