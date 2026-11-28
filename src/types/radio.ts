export interface RadioStation {
  id: string;
  stationNumber: number;
  slug: string;
  youtubeId: string;
  youtubeUrl: string;
  name: string;
  rawTitle: string;
  authorName: string;
  genre: string;
  tagline: string;
  frequency: string;
  accentColor: string;
  secondaryColor: string;
  thumbnailUrl: string;
  fallbackArtworkGradient: string;
  estimatedDurationSec: number;
  audioSources: {
    opusFile: string;
    m4aFile: string;
  };
}

export type PlaybackStatus =
  | 'locked'
  | 'tuning'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'signal_lost';

export type ActiveSourceMode = 'static_audio' | 'youtube_fallback' | 'none';

export type TrackEntryKind = 'track' | 'intro' | 'segment' | 'placeholder';

export interface StationTrack {
  index: number;
  startTimeSec: number;
  endTimeSec: number;
  kind: TrackEntryKind;
  title: string;
  artist: string | null;
  rawLabel: string;
}

export interface AudioSourceConfig {
  /** Base URL for Cloudflare R2, Archive.org, or local /audio folder (no trailing slash) */
  audioBaseUrl: string;
  /** Allow falling back to hidden YouTube IFrame preview when static audio is missing */
  allowYouTubeFallback: boolean;
}
