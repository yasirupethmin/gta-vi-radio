import type { RadioStation, StationTrack } from '../types/radio';

export interface MediaSessionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeekTo?: (time: number) => void;
}

function getMediaSession(): MediaSession | null {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return null;
  }
  return navigator.mediaSession ?? null;
}

function safeSetActionHandler(
  mediaSession: MediaSession,
  action: MediaSessionAction,
  handler: MediaSessionActionHandler | null,
): void {
  try {
    mediaSession.setActionHandler(action, handler);
  } catch {
    // Some browsers do not support every MediaSessionAction (e.g., seekto)
  }
}

/**
 * Updates navigator.mediaSession metadata, playbackState, and lock-screen action handlers
 * for native iOS/Android/Desktop background radio controls.
 */
export function updateMediaSession(
  station: RadioStation,
  isPlaying: boolean,
  handlers: MediaSessionHandlers,
  activeTrack: StationTrack | null = null,
): void {
  const mediaSession = getMediaSession();
  if (!mediaSession) return;

  const hasIdentifiedTrack = Boolean(activeTrack && activeTrack.kind === 'track');
  const title = hasIdentifiedTrack && activeTrack ? activeTrack.title : station.name;
  const artist =
    hasIdentifiedTrack && activeTrack
      ? `${activeTrack.artist ?? station.name} • ${station.name} (${station.frequency})`
      : `${station.frequency} • ${station.genre}`;

  try {
    if (typeof MediaMetadata !== 'undefined') {
      mediaSession.metadata = new MediaMetadata({
        title,
        artist,
        album: 'VICE CITY FM // GTA VI Radio',
        artwork: station.thumbnailUrl
          ? [
              {
                src: station.thumbnailUrl,
                sizes: '480x360',
                type: 'image/jpeg',
              },
            ]
          : [],
      });
    }
  } catch {
    // Ignore MediaMetadata errors on older browsers
  }

  try {
    mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  } catch {
    // Ignore playbackState errors
  }

  safeSetActionHandler(mediaSession, 'play', handlers.onPlay);
  safeSetActionHandler(mediaSession, 'pause', handlers.onPause);
  safeSetActionHandler(mediaSession, 'previoustrack', handlers.onPrev);
  safeSetActionHandler(mediaSession, 'nexttrack', handlers.onNext);
  safeSetActionHandler(
    mediaSession,
    'seekto',
    handlers.onSeekTo
      ? (details) => {
          if (typeof details.seekTime === 'number' && Number.isFinite(details.seekTime)) {
            handlers.onSeekTo?.(details.seekTime);
          }
        }
      : null,
  );
}

/**
 * Safely updates the OS lock-screen scrub bar position state when duration and position are valid.
 */
export function updateMediaPositionState(duration: number, position: number): void {
  const mediaSession = getMediaSession();
  if (!mediaSession || typeof mediaSession.setPositionState !== 'function') {
    return;
  }

  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(position)) {
    return;
  }

  const clampedPosition = Math.max(0, Math.min(duration, position));

  try {
    mediaSession.setPositionState({
      duration,
      playbackRate: 1,
      position: clampedPosition,
    });
  } catch {
    // Ignore invalid state errors across browser implementations
  }
}

/**
 * Clears navigator.mediaSession playbackState when powered off.
 */
export function clearMediaSession(): void {
  const mediaSession = getMediaSession();
  if (!mediaSession) return;

  try {
    mediaSession.playbackState = 'none';
  } catch {
    // Ignore
  }
}
