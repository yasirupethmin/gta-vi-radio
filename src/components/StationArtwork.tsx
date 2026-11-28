import { useState } from 'react';
import { Disc3 } from 'lucide-react';
import type { PlaybackStatus, RadioStation } from '../types/radio';

interface StationArtworkProps {
  station: RadioStation;
  className?: string;
  iconClassName?: string;
  alt?: string;
}

/**
 * Displays station cover artwork with automatic fallback to the station's
 * signature gradient and vinyl disc emblem if thumbnail loading fails.
 */
export function StationArtwork({
  station,
  className = 'w-full h-full',
  iconClassName = 'w-7 h-7',
  alt,
}: StationArtworkProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(station.thumbnailUrl) && failedSrc !== station.thumbnailUrl;

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      style={{ background: station.fallbackArtworkGradient }}
    >
      {showImage ? (
        <img
          src={station.thumbnailUrl}
          alt={alt ?? `${station.name} artwork`}
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(station.thumbnailUrl)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <Disc3
            className={`${iconClassName} text-white/80`}
            aria-hidden="true"
          />
        </div>
      )}
    </div>
  );
}

/**
 * Formats seconds into MM:SS or H:MM:SS for radio playback readouts.
 */
export function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return '00:00';
  }
  const rounded = Math.floor(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export interface StatusDisplayMeta {
  label: string;
  dotColor: string;
  badgeClasses: string;
  isLivePulse: boolean;
}

/**
 * Maps PlaybackStatus into clean, user-friendly status badge metadata.
 */
export function getStatusMeta(status: PlaybackStatus): StatusDisplayMeta {
  switch (status) {
    case 'playing':
      return {
        label: 'ON AIR',
        dotColor: '#05ffa1',
        badgeClasses: 'border-[#05ffa1]/35 bg-[#05ffa1]/12 text-[#05ffa1]',
        isLivePulse: true,
      };
    case 'tuning':
    case 'loading':
      return {
        label: 'TUNING',
        dotColor: '#ffb84d',
        badgeClasses: 'border-[#ffb84d]/35 bg-[#ffb84d]/12 text-[#ffb84d]',
        isLivePulse: true,
      };
    case 'signal_lost':
      return {
        label: 'SIGNAL LOST',
        dotColor: '#ff3e6c',
        badgeClasses: 'border-[#ff3e6c]/45 bg-[#ff3e6c]/14 text-[#ff6b8f]',
        isLivePulse: false,
      };
    case 'paused':
      return {
        label: 'PAUSED',
        dotColor: '#00f0ff',
        badgeClasses: 'border-[#00f0ff]/35 bg-[#00f0ff]/10 text-[#66f6ff]',
        isLivePulse: false,
      };
    case 'locked':
    default:
      return {
        label: 'STANDBY',
        dotColor: '#a78bfa',
        badgeClasses: 'border-white/15 bg-white/6 text-white/70',
        isLivePulse: false,
      };
  }
}
