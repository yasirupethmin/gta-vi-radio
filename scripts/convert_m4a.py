#!/usr/bin/env python3
"""
Local Opus -> M4A (AAC) Converter for GTA VI Radio
--------------------------------------------------
Converts extracted `.opus` station tracks in `scripts/output_audio/` into
iOS Safari-compatible `.m4a` (AAC-LC, 128 kbps, `-movflags +faststart`) files
in parallel without making any additional YouTube requests.

Why this exists:
  1. Extracting `--format opus` first cuts YouTube requests in half.
  2. Encoding `.m4a` at 128 kbps keeps the full 50-file library (~7.77 GB)
     under Cloudflare R2's 10 GB Free Tier.

Usage:
  python scripts/convert_m4a.py
  python scripts/convert_m4a.py --only 07,14,21 --workers 4
  python scripts/convert_m4a.py --bitrate 128k --overwrite
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
DEFAULT_INPUT_DIR = SCRIPT_DIR / "output_audio"


def parse_only_filter(raw: str | None) -> set[str] | None:
    if not raw:
        return None
    tokens: set[str] = set()
    for part in raw.split(","):
        cleaned = part.strip()
        if not cleaned:
            continue
        tokens.add(cleaned)
        if cleaned.isdigit():
            tokens.add(cleaned.zfill(2))
    return tokens or None


def matches_filter(path: Path, only_filter: set[str] | None) -> bool:
    if not only_filter:
        return True
    stem = path.stem
    prefix = stem.split("-", 1)[0]
    return stem in only_filter or prefix in only_filter


def convert_one(
    ffmpeg_bin: str,
    opus_path: Path,
    bitrate: str,
    overwrite: bool,
) -> tuple[str, bool, str]:
    m4a_path = opus_path.with_suffix(".m4a")
    if not overwrite and m4a_path.exists() and m4a_path.stat().st_size > 0:
        return opus_path.name, True, "skipped (already exists)"

    tmp_path = opus_path.with_suffix(".tmp.m4a")
    if tmp_path.exists():
        tmp_path.unlink()

    cmd = [
        ffmpeg_bin,
        "-y",
        "-loglevel",
        "error",
        "-i",
        str(opus_path),
        "-vn",
        "-c:a",
        "aac",
        "-b:a",
        bitrate,
        "-movflags",
        "+faststart",
        "-f",
        "ipod",
        str(tmp_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0 or not tmp_path.exists() or tmp_path.stat().st_size == 0:
        if tmp_path.exists():
            tmp_path.unlink()
        return opus_path.name, False, res.stderr.strip() or f"ffmpeg exited with {res.returncode}"

    tmp_path.replace(m4a_path)
    mb = m4a_path.stat().st_size / (1024 * 1024)
    return opus_path.name, True, f"saved {m4a_path.name} ({mb:.1f} MB)"


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Convert local .opus station files into faststart .m4a (AAC) fallbacks."
    )
    parser.add_argument(
        "--input-dir",
        type=Path,
        default=DEFAULT_INPUT_DIR,
        help=f"Directory containing .opus files (default: {DEFAULT_INPUT_DIR})",
    )
    parser.add_argument(
        "--only",
        default=None,
        help="Comma-separated station IDs or slugs (e.g. --only 07,14,21)",
    )
    parser.add_argument(
        "--bitrate",
        default="128k",
        help="AAC target bitrate (default: 128k, keeps 50-file set < 10 GB)",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=4,
        help="Parallel ffmpeg worker count (default: 4)",
    )
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Re-encode even if the target .m4a file already exists",
    )
    args = parser.parse_args()

    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        print("[error] 'ffmpeg' was not found on PATH.", file=sys.stderr)
        return 1

    if not args.input_dir.exists():
        print(f"[error] Directory not found: {args.input_dir}", file=sys.stderr)
        return 1

    only_filter = parse_only_filter(args.only)
    opus_files = sorted(
        p for p in args.input_dir.glob("*.opus") if matches_filter(p, only_filter)
    )
    if not opus_files:
        print("[warn] No matching .opus files found.")
        return 0

    print(f"Converting {len(opus_files)} .opus file(s) -> .m4a ({args.bitrate}, workers={args.workers})")
    failures = 0
    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        futures = {
            pool.submit(convert_one, ffmpeg_bin, p, args.bitrate, args.overwrite): p
            for p in opus_files
        }
        for fut in as_completed(futures):
            name, ok, msg = fut.result()
            tag = "ok" if ok else "error"
            print(f"[{tag}] {name} -> {msg}", flush=True)
            if not ok:
                failures += 1

    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
