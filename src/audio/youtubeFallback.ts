/**
 * Lightweight lazy loader & hidden controller for the YouTube IFrame Player API.
 * Used ONLY when static `.opus`/`.m4a` audio files are unavailable AND the user
 * has explicitly enabled `allowYouTubeFallback`.
 */

export interface YTPlayerInstance {
  loadVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  setPlaybackQuality: (suggestedQuality: string) => void;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      height?: string | number;
      width?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number | undefined>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { target: YTPlayerInstance; data: number }) => void;
        onError?: (event: { target: YTPlayerInstance; data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState?: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export type YouTubePlayerStatus = 'loading' | 'playing' | 'paused' | 'ended';

export interface YouTubeFallbackCallbacks {
  onStatusChange?: (status: YouTubePlayerStatus) => void;
  onDuration?: (durationSec: number) => void;
  onError?: (detail: string) => void;
}

const YOUTUBE_API_URL = 'https://www.youtube.com/iframe_api';
const API_LOAD_TIMEOUT_MS = 12000;

let apiPromise: Promise<YTNamespace> | null = null;

function describeYouTubeError(code: number): string {
  switch (code) {
    case 2:
      return 'Invalid YouTube station ID.';
    case 5:
      return 'YouTube HTML5 player playback error.';
    case 100:
      return 'YouTube station video was removed or is private.';
    case 101:
    case 150:
      return 'Video owner disabled embedded playback for this station.';
    default:
      return `YouTube fallback error (code ${code}).`;
  }
}

/**
 * Lazily injects the YouTube IFrame API script once and resolves when `YT.Player` is ready.
 */
export function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('YouTube IFrame API requires a browser environment.'));
  }

  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }

  if (apiPromise) {
    return apiPromise;
  }

  apiPromise = new Promise<YTNamespace>((resolve, reject) => {
    let settled = false;
    const prevReady = window.onYouTubeIframeAPIReady;

    const timeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      apiPromise = null;
      reject(new Error('Timed out loading YouTube IFrame Player API.'));
    }, API_LOAD_TIMEOUT_MS);

    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') {
        try {
          prevReady();
        } catch {
          // Ignore errors from unrelated listeners
        }
      }
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      if (window.YT && typeof window.YT.Player === 'function') {
        resolve(window.YT);
      } else {
        apiPromise = null;
        reject(new Error('YouTube IFrame API loaded without YT.Player.'));
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${YOUTUBE_API_URL}"]`,
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = YOUTUBE_API_URL;
      script.async = true;
      script.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        apiPromise = null;
        reject(new Error('Failed to load YouTube IFrame Player API script.'));
      };
      document.head.appendChild(script);
    }
  });

  return apiPromise;
}

/**
 * Hidden 1px x 1px YouTube audio-preview fallback controller.
 */
export class YouTubeFallbackController {
  private container: HTMLDivElement | null = null;
  private mountEl: HTMLDivElement | null = null;
  private player: YTPlayerInstance | null = null;
  private isReady = false;
  private destroyed = false;
  private currentLoadToken = 0;
  private pendingVolume = 80;
  private pendingMuted = false;
  private pendingStartSec = 0;
  private callbacks: YouTubeFallbackCallbacks = {};

  private ensureContainer(): HTMLDivElement {
    if (this.container && this.mountEl && document.body.contains(this.container)) {
      return this.mountEl;
    }

    const container = document.createElement('div');
    container.setAttribute('aria-hidden', 'true');
    container.dataset.ytFallback = 'true';
    Object.assign(container.style, {
      position: 'fixed',
      width: '1px',
      height: '1px',
      left: '-9999px',
      top: '-9999px',
      opacity: '0.001',
      pointerEvents: 'none',
      overflow: 'hidden',
    });

    const mount = document.createElement('div');
    container.appendChild(mount);
    document.body.appendChild(container);

    this.container = container;
    this.mountEl = mount;
    return mount;
  }

  private applyAudioSettings(): void {
    if (!this.player || !this.isReady) return;
    try {
      this.player.setVolume(Math.max(0, Math.min(100, Math.round(this.pendingVolume))));
      if (this.pendingMuted) {
        this.player.mute();
      } else {
        this.player.unMute();
      }
      this.player.setPlaybackQuality('highres');
    } catch {
      // Ignore YT API calls before iframe finishes initializing
    }
  }

  async load(
    youtubeId: string,
    startSeconds: number,
    callbacks: YouTubeFallbackCallbacks,
  ): Promise<void> {
    this.destroyed = false;
    this.callbacks = callbacks;
    this.pendingStartSec = Math.max(0, Math.floor(startSeconds));
    const token = ++this.currentLoadToken;

    callbacks.onStatusChange?.('loading');

    try {
      const YT = await loadYouTubeIframeApi();
      if (this.destroyed || token !== this.currentLoadToken) return;

      if (this.player && this.isReady) {
        this.player.loadVideoById({
          videoId: youtubeId,
          startSeconds: this.pendingStartSec,
        });
        this.applyAudioSettings();
        this.player.playVideo();
        return;
      }

      // Clean up any half-initialized player before creating a new one
      this.destroyPlayerOnly();
      const mount = this.ensureContainer();

      this.player = new YT.Player(mount, {
        width: 1,
        height: 1,
        videoId: youtubeId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          enablejsapi: 1,
          fs: 0,
          iv_load_policy: 3,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          start: this.pendingStartSec,
          origin: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
        events: {
          onReady: (event) => {
            if (this.destroyed || token !== this.currentLoadToken) return;
            this.isReady = true;
            this.player = event.target;
            this.applyAudioSettings();
            if (this.pendingStartSec > 0) {
              try {
                event.target.seekTo(this.pendingStartSec, true);
              } catch {
                // Ignore
              }
            }
            event.target.playVideo();
            const dur = event.target.getDuration?.();
            if (typeof dur === 'number' && Number.isFinite(dur) && dur > 0) {
              this.callbacks.onDuration?.(dur);
            }
          },
          onStateChange: (event) => {
            if (this.destroyed || token !== this.currentLoadToken) return;
            const state = event.data;
            // YT.PlayerState: 0=ENDED, 1=PLAYING, 2=PAUSED, 3=BUFFERING, 5=CUED
            if (state === 1) {
              try {
                event.target.setPlaybackQuality('highres');
              } catch {
                // Ignore
              }
              const dur = event.target.getDuration?.();
              if (typeof dur === 'number' && Number.isFinite(dur) && dur > 0) {
                this.callbacks.onDuration?.(dur);
              }
              this.callbacks.onStatusChange?.('playing');
            } else if (state === 2) {
              this.callbacks.onStatusChange?.('paused');
            } else if (state === 3) {
              this.callbacks.onStatusChange?.('loading');
            } else if (state === 0) {
              // Loop 24/7 radio playback
              try {
                event.target.seekTo(0, true);
                event.target.playVideo();
              } catch {
                this.callbacks.onStatusChange?.('ended');
              }
            }
          },
          onError: (event) => {
            if (this.destroyed || token !== this.currentLoadToken) return;
            this.callbacks.onError?.(describeYouTubeError(event.data));
          },
        },
      });
    } catch (err) {
      if (this.destroyed || token !== this.currentLoadToken) return;
      const message =
        err instanceof Error ? err.message : 'Unable to initialize YouTube fallback player.';
      callbacks.onError?.(message);
    }
  }

  play(): void {
    if (!this.player || !this.isReady) return;
    try {
      this.player.playVideo();
    } catch {
      // Ignore
    }
  }

  pause(): void {
    if (!this.player || !this.isReady) return;
    try {
      this.player.pauseVideo();
    } catch {
      // Ignore
    }
  }

  stop(): void {
    this.currentLoadToken += 1;
    if (!this.player || !this.isReady) return;
    try {
      this.player.pauseVideo();
      this.player.stopVideo();
    } catch {
      // Ignore
    }
  }

  seekTo(seconds: number): void {
    const target = Math.max(0, seconds);
    this.pendingStartSec = target;
    if (!this.player || !this.isReady) return;
    try {
      this.player.seekTo(target, true);
    } catch {
      // Ignore
    }
  }

  setVolume(volume0to100: number): void {
    this.pendingVolume = Math.max(0, Math.min(100, volume0to100));
    if (!this.player || !this.isReady) return;
    try {
      this.player.setVolume(Math.round(this.pendingVolume));
    } catch {
      // Ignore
    }
  }

  mute(): void {
    this.pendingMuted = true;
    if (!this.player || !this.isReady) return;
    try {
      this.player.mute();
    } catch {
      // Ignore
    }
  }

  unMute(): void {
    this.pendingMuted = false;
    if (!this.player || !this.isReady) return;
    try {
      this.player.unMute();
    } catch {
      // Ignore
    }
  }

  getCurrentTime(): number {
    if (!this.player || !this.isReady) return 0;
    try {
      const t = this.player.getCurrentTime();
      return typeof t === 'number' && Number.isFinite(t) ? t : 0;
    } catch {
      return 0;
    }
  }

  getDuration(): number {
    if (!this.player || !this.isReady) return 0;
    try {
      const d = this.player.getDuration();
      return typeof d === 'number' && Number.isFinite(d) ? d : 0;
    } catch {
      return 0;
    }
  }

  private destroyPlayerOnly(): void {
    this.isReady = false;
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // Ignore
      }
      this.player = null;
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.currentLoadToken += 1;
    this.destroyPlayerOnly();
    if (this.container && this.container.parentNode) {
      this.container.parentNode.removeChild(this.container);
    }
    this.container = null;
    this.mountEl = null;
  }
}
