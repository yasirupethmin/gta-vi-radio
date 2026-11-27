#!/usr/bin/env bash
set -euo pipefail

# Upload extracted GTA VI Radio audio files (.opus & .m4a) to free static hosting:
# Cloudflare R2 (via wrangler or rclone) or Internet Archive (via ia CLI).
#
# Examples:
#   ./scripts/upload_r2.sh --provider wrangler --bucket gta-vi-radio --prefix audio --apply-cors
#   ./scripts/upload_r2.sh --provider rclone --bucket r2:gta-vi-radio --prefix audio
#   ./scripts/upload_r2.sh --provider ia --bucket gta-vi-radio-stations

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROVIDER="wrangler"
BUCKET="gta-vi-radio"
PREFIX="audio"
SOURCE_DIR="${SCRIPT_DIR}/output_audio"
APPLY_CORS=false
DRY_RUN=false
CACHE_CONTROL="public, max-age=31536000, immutable"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --provider) PROVIDER="$2"; shift 2 ;;
    --bucket) BUCKET="$2"; shift 2 ;;
    --prefix) PREFIX="$2"; shift 2 ;;
    --source-dir) SOURCE_DIR="$2"; shift 2 ;;
    --apply-cors) APPLY_CORS=true; shift ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help)
      sed -n '3,12p' "$0"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

if [[ ! -d "$SOURCE_DIR" ]]; then
  echo "Error: Source directory not found: $SOURCE_DIR" >&2
  echo "Run 'python3 scripts/extract_audio.py' first." >&2
  exit 1
fi

shopt -s nullglob
AUDIO_FILES=("${SOURCE_DIR}"/*.opus "${SOURCE_DIR}"/*.m4a)
shopt -u nullglob

if [[ ${#AUDIO_FILES[@]} -eq 0 ]]; then
  echo "No .opus or .m4a files found in $SOURCE_DIR."
  exit 0
fi

NORMALIZED_PREFIX="${PREFIX#/}"
NORMALIZED_PREFIX="${NORMALIZED_PREFIX%/}"

content_type_for() {
  case "$1" in
    *.opus) echo "audio/ogg; codecs=opus" ;;
    *.m4a)  echo "audio/mp4" ;;
    *)      echo "application/octet-stream" ;;
  esac
}

echo "VICE CITY FM // Static Audio Uploader"
echo "Provider:   $PROVIDER"
echo "Target:     $BUCKET"
echo "Prefix:     ${NORMALIZED_PREFIX:-"(root)"}"
echo "Files:      ${#AUDIO_FILES[@]}"
echo

case "$PROVIDER" in
  wrangler)
    if ! command -v wrangler >/dev/null 2>&1; then
      echo "Error: 'wrangler' CLI not found. Install via: npm install -g wrangler" >&2
      exit 1
    fi

    if [[ "$APPLY_CORS" == true ]]; then
      CORS_FILE="${SCRIPT_DIR}/r2-cors.json"
      echo "[cors] Applying ${CORS_FILE} to R2 bucket '${BUCKET}'..."
      if [[ "$DRY_RUN" == true ]]; then
        echo "  [dry-run] wrangler r2 bucket cors put \"${BUCKET}\" --file \"${CORS_FILE}\""
      else
        wrangler r2 bucket cors put "${BUCKET}" --file "${CORS_FILE}"
      fi
    fi

    INDEX=0
    TOTAL=${#AUDIO_FILES[@]}
    for FILE in "${AUDIO_FILES[@]}"; do
      INDEX=$((INDEX + 1))
      BASENAME="$(basename "$FILE")"
      KEY="${BASENAME}"
      if [[ -n "$NORMALIZED_PREFIX" ]]; then
        KEY="${NORMALIZED_PREFIX}/${BASENAME}"
      fi
      CT="$(content_type_for "$FILE")"

      echo "[${INDEX}/${TOTAL}] Uploading ${KEY} (${CT})..."
      if [[ "$DRY_RUN" == true ]]; then
        echo "  [dry-run] wrangler r2 object put \"${BUCKET}/${KEY}\" --file \"${FILE}\" --content-type \"${CT}\" --cache-control \"${CACHE_CONTROL}\" --remote"
      else
        wrangler r2 object put "${BUCKET}/${KEY}" \
          --file "${FILE}" \
          --content-type "${CT}" \
          --cache-control "${CACHE_CONTROL}" \
          --remote
      fi
    done
    ;;

  rclone)
    if ! command -v rclone >/dev/null 2>&1; then
      echo "Error: 'rclone' not found. Install from https://rclone.org/downloads/" >&2
      exit 1
    fi

    DEST="${BUCKET}"
    if [[ -n "$NORMALIZED_PREFIX" ]]; then
      DEST="${BUCKET}/${NORMALIZED_PREFIX}"
    fi

    EXTRA_FLAGS=()
    if [[ "$DRY_RUN" == true ]]; then
      EXTRA_FLAGS+=("--dry-run")
    fi

    echo "[rclone] Syncing .opus files (Content-Type: audio/ogg; codecs=opus)..."
    rclone copy "${SOURCE_DIR}" "${DEST}" \
      --include "*.opus" \
      --header-upload "Content-Type: audio/ogg; codecs=opus" \
      --header-upload "Cache-Control: ${CACHE_CONTROL}" \
      --progress "${EXTRA_FLAGS[@]}"

    echo "[rclone] Syncing .m4a files (Content-Type: audio/mp4)..."
    rclone copy "${SOURCE_DIR}" "${DEST}" \
      --include "*.m4a" \
      --header-upload "Content-Type: audio/mp4" \
      --header-upload "Cache-Control: ${CACHE_CONTROL}" \
      --progress "${EXTRA_FLAGS[@]}"
    ;;

  ia)
    if ! command -v ia >/dev/null 2>&1; then
      echo "Error: 'ia' CLI not found. Install via: pip install internetarchive && ia configure" >&2
      exit 1
    fi

    echo "[ia] Uploading ${#AUDIO_FILES[@]} files to Archive.org item '${BUCKET}'..."
    if [[ "$DRY_RUN" == true ]]; then
      echo "  [dry-run] ia upload \"${BUCKET}\" <${#AUDIO_FILES[@]} files> --metadata=\"mediatype:audio\" --metadata=\"title:VICE CITY FM // GTA VI Radio\""
    else
      ia upload "${BUCKET}" "${AUDIO_FILES[@]}" \
        --metadata="mediatype:audio" \
        --metadata="title:VICE CITY FM // GTA VI Radio" \
        --retries=3
    fi
    echo
    echo "Public base URL will be: https://archive.org/download/${BUCKET}"
    ;;

  *)
    echo "Error: Unsupported provider '${PROVIDER}'. Use wrangler, rclone, or ia." >&2
    exit 1
    ;;
esac

echo
echo "[done] Upload step finished."
