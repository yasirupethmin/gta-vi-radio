import { useState } from 'react';
import { Disc3 } from 'lucide-react';
import type { PlaybackStatus, RadioStation } from '../types/radio';

interface StationArtworkProps {
  station: RadioStation;
  className?: string;
  iconClassName?: string;
  isSpinning?: boolean;
  alt?: string;
}

/**
 * Displays station cover artwork with automatic fallback to the station's
 * signature neon gradient and vinyl disc emblem if thumbnail loading fails.
 */
export function StationArtwork({
  station,
  className = 'w-full h-full',
  iconClassName = 'w-8 h-8',
  isSpinning = false,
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
            className={`${iconClassName} text-white/80 drop-shadow-[0_0_12px_rgba(255,255,255,0.45)] ${
              isSpinning ? 'animate-vice-spin' : ''
            }`}
            aria-hidden="true"
          />
        </div>
      )}
    </div>
  );
}

/**
 * Formats seconds into MM:SS or HH:MM:SS for radio playback readouts.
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
 * Maps PlaybackStatus into consistent neon HUD badge styling and copy.
 */
export function getStatusMeta(status: PlaybackStatus): StatusDisplayMeta {
  switch (status) {
    case 'playing':
      return {
        label: 'ON AIR',
        dotColor: '#05ffa1',
        badgeClasses:
          'border-[#05ffa1]/45 bg-[#05ffa1]/15 text-[#05ffa1] shadow-[0_0_16px_rgba(5,255,161,0.25)]',
        isLivePulse: true,
      };
    case 'tuning':
    case 'loading':
      return {
        label: 'TUNING...',
        dotColor: '#ffb84d',
        badgeClasses:
          'border-[#ffb84d]/45 bg-[#ffb84d]/15 text-[#ffb84d] shadow-[0_0_16px_rgba(255,184,77,0.22)]',
        isLivePulse: true,
      };
    case 'signal_lost':
      return {
        label: 'SIGNAL LOST',
        dotColor: '#ff3e6c',
        badgeClasses:
          'border-[#ff3e6c]/55 bg-[#ff3e6c]/15 text-[#ff5c85] shadow-[0_0_18px_rgba(255,62,108,0.28)]',
        isLivePulse: false,
      };
    case 'paused':
      return {
        label: 'PAUSED',
        dotColor: '#00f0ff',
        badgeClasses:
          'border-[#00f0ff]/40 bg-[#00f0ff]/12 text-[#00f0ff]',
        isLivePulse: false,
      };
    case 'locked':
    default:
      return {
        label: 'STANDBY',
        dotColor: '#b967ff',
        badgeClasses:
          'border-white/20 bg-white/8 text-white/75',
        isLivePulse: false,
      };
  }
}

/**
 * Generates a short uppercase callsign abbreviation for the circular Radio Wheel.
 */
export function getStationShortTag(station: RadioStation): string {
  const num = String(station.stationNumber).padStart(2, '0');
  const cleaned = station.name
    .replace(/\b(radio|fm|records)\b/gi, '')
    .trim();
  const token = (cleaned.split(/\s+/)[0] || station.name.split(/\s+/)[0] || num).toUpperCase();
  return token.slice(0, 6);
}
