import type { RadioStation } from '../types/radio';

/**
 * Computes the deterministic 24/7 live broadcast playback offset (in seconds)
 * for a station of `durationSec` at the given wall-clock timestamp.
 */
export function computeLiveOffsetSeconds(durationSec: number, nowMs?: number): number {
  const safeDuration =
    Number.isFinite(durationSec) && durationSec > 0 ? Math.max(1, Math.floor(durationSec)) : 1;
  const timestampMs = nowMs !== undefined && Number.isFinite(nowMs) ? nowMs : Date.now();
  const epochSeconds = Math.max(0, Math.floor(timestampMs / 1000));
  return epochSeconds % safeDuration;
}

/**
 * Formats seconds as `MM:SS` (under 1 hour) or `HH:MM:SS` (1 hour or more).
 */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '00:00';
  }

  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  const pad = (n: number) => String(n).padStart(2, '0');

  if (hours > 0) {
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }

  return `${pad(mins)}:${pad(secs)}`;
}

/**
 * Normalizes a base URL by trimming whitespace and stripping trailing slashes,
 * defaulting to `'/audio'` if empty.
 */
export function normalizeAudioBaseUrl(baseUrl: string | undefined | null): string {
  const trimmed = (baseUrl ?? '').trim().replace(/\/+$/, '');
  return trimmed.length > 0 ? trimmed : '/audio';
}

/**
 * Builds the exact `.opus` and `.m4a` audio file URLs for a given station and base URL.
 */
export function buildStationAudioUrls(
  baseUrl: string,
  station: RadioStation,
): { opusUrl: string; m4aUrl: string } {
  const normalizedBase = normalizeAudioBaseUrl(baseUrl);
  const opusFile = station.audioSources.opusFile.replace(/^\/+/, '');
  const m4aFile = station.audioSources.m4aFile.replace(/^\/+/, '');

  return {
    opusUrl: `${normalizedBase}/${opusFile}`,
    m4aUrl: `${normalizedBase}/${m4aFile}`,
  };
}
