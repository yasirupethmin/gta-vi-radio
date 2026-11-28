import { useState, type RefObject } from 'react';
import {
  AlertTriangle,
  Check,
  Loader2,
  Music2,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Settings2,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Star,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  extractSongCountLabel,
  formatDurationCompact,
} from '../data/stationHelpers';
import type {
  ActiveSourceMode,
  PlaybackStatus,
  RadioStation,
  StationTrack,
} from '../types/radio';
import { FmTunerScale } from './FmTunerScale';
import { StationArtwork, formatTime, getStatusMeta } from './StationArtwork';
import { StationTracklist } from './StationTracklist';
import { Visualizer } from './Visualizer';

interface NowPlayingDeckProps {
  deckRef?: RefObject<HTMLElement | null>;
  stations: RadioStation[];
  station: RadioStation;
  tracks: readonly StationTrack[];
  activeTimelineEntry: StationTrack | null;
  nowPlayingTrack: StationTrack | null;
  isTracklistOpen: boolean;
  status: PlaybackStatus;
  activeSourceMode: ActiveSourceMode;
  isMuted: boolean;
  volume: number;
  liveSyncEnabled: boolean;
  currentTimeSec: number;
  durationSec: number;
  isFavorite: boolean;
  errorDetail: string | null;
  attemptedUrl: string | null;
  analyserNode: AnalyserNode | null;
  corsFallbackActive: boolean;
  onSelectStation: (stationId: string) => void;
  onToggleTracklist: () => void;
  onTogglePlayPause: () => void;
  onNextStation: () => void;
  onPrevStation: () => void;
  onRandomStation: () => void;
  onToggleMute: () => void;
  onSetVolume: (volume: number) => void;
  onToggleLiveSync: () => void;
  onRestartFromBeginning: () => void;
  onSeekTo: (seconds: number) => void;
  onToggleFavorite: () => void;
  onRetryStation: () => void;
  onEnableYouTubeFallbackNow: () => void;
  onOpenSettings: () => void;
}

/**
 * Clean primary radio deck displaying active station metadata, visualizer,
 * interactive FM band scale, 24/7 live sync timeline, transport, and recovery actions.
 */
export function NowPlayingDeck({
  deckRef,
  stations,
  station,
  tracks,
  activeTimelineEntry,
  nowPlayingTrack,
  isTracklistOpen,
  status,
  activeSourceMode,
  isMuted,
  volume,
  liveSyncEnabled,
  currentTimeSec,
  durationSec,
  isFavorite,
  errorDetail,
  attemptedUrl,
  analyserNode,
  corsFallbackActive,
  onSelectStation,
  onToggleTracklist,
  onTogglePlayPause,
  onNextStation,
  onPrevStation,
  onRandomStation,
  onToggleMute,
  onSetVolume,
  onToggleLiveSync,
  onRestartFromBeginning,
  onSeekTo,
  onToggleFavorite,
  onRetryStation,
  onEnableYouTubeFallbackNow,
  onOpenSettings,
}: NowPlayingDeckProps) {
  const [copiedLink, setCopiedLink] = useState(false);

  const statusMeta = getStatusMeta(status);
  const safeDuration =
    durationSec > 0 ? durationSec : Math.max(1, station.estimatedDurationSec);
  const clampedTime = Math.min(Math.max(0, currentTimeSec), safeDuration);
  const progressPct = Math.min(100, Math.max(0, (clampedTime / safeDuration) * 100));
  const volumePct = Math.round((isMuted ? 0 : volume) * 100);
  const isPlaying = status === 'playing';
  const isLoading = status === 'tuning' || status === 'loading';
  const trackCountLabel = extractSongCountLabel(station.rawTitle);
  const compactLength = formatDurationCompact(safeDuration);

  const handleCopyShareLink = async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('station', station.id);
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <section
      ref={deckRef}
      aria-label="Now Playing Radio Deck"
      className="vice-card vice-player-glow relative flex flex-col gap-4 overflow-hidden rounded-3xl p-5 sm:p-6"
    >
      {/* Subtle Top Station Color Accent Line */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-0.5 transition-colors duration-500"
        style={{
          background: `linear-gradient(90deg, ${station.accentColor}, ${station.secondaryColor})`,
        }}
      />

      {/* Station Identity Header */}
      <div className="flex items-start gap-4">
        <div
          className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border shadow-lg sm:h-24 sm:w-24"
          style={{
            borderColor: `${station.accentColor}55`,
          }}
        >
          <StationArtwork
            station={station}
            className="h-full w-full"
            iconClassName="h-9 w-9"
          />
          <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-sm">
            #{String(station.stationNumber).padStart(2, '0')}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          {/* Status + Frequency + Genre Row */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="rounded-full px-2.5 py-0.5 font-mono text-xs font-bold"
              style={{
                backgroundColor: `${station.accentColor}20`,
                color: station.accentColor,
              }}
            >
              {station.frequency}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${statusMeta.badgeClasses}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${statusMeta.isLivePulse ? 'animate-pulse' : ''}`}
                style={{ backgroundColor: statusMeta.dotColor }}
              />
              {statusMeta.label}
            </span>

            {activeSourceMode === 'youtube_fallback' && (
              <span className="rounded-full border border-[#ff2e93]/35 bg-[#ff2e93]/12 px-2 py-0.5 text-[10px] font-semibold text-[#ff8ac6]">
                YouTube Audio
              </span>
            )}
          </div>

          {/* Station Title & Actions */}
          <div className="mt-1.5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="truncate text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                {station.name}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-white/60">
                {station.genre}
                <span className="mx-1.5 text-white/30">·</span>
                <span>{compactLength}</span>
                {trackCountLabel && (
                  <>
                    <span className="mx-1.5 text-white/30">·</span>
                    <span>{trackCountLabel}</span>
                  </>
                )}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyShareLink}
                aria-label={`Copy link to ${station.name}`}
                title="Copy direct station link"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/60 transition hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
              >
                {copiedLink ? (
                  <Check className="h-4 w-4 text-[#05ffa1]" aria-hidden="true" />
                ) : (
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleFavorite}
                aria-pressed={isFavorite}
                aria-label={
                  isFavorite
                    ? `Remove ${station.name} from favorites`
                    : `Add ${station.name} to favorites`
                }
                title="Toggle favorite (F)"
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
                  isFavorite
                    ? 'border-[#ffb84d]/50 bg-[#ffb84d]/15 text-[#ffb84d]'
                    : 'border-white/10 bg-white/[0.04] text-white/60 hover:border-white/25 hover:text-white'
                }`}
              >
                <Star
                  className={`h-4 w-4 ${isFavorite ? 'fill-[#ffb84d]' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-white/55">
            {station.tagline}
          </p>
        </div>
      </div>

      {/* Live Identified Now Playing Track (hidden for intros, segments, placeholders) */}
      {nowPlayingTrack && (
        <div
          aria-label="Current track"
          className="vice-surface flex items-center gap-3 rounded-2xl px-3.5 py-2.5"
        >
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]"
            style={{ color: station.accentColor }}
          >
            <Music2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold tracking-wider text-white/45 uppercase">
              Now Playing · {formatTime(nowPlayingTrack.startTimeSec)}
            </p>
            <p className="truncate text-sm font-bold text-white">
              {nowPlayingTrack.title}
              {nowPlayingTrack.artist && (
                <span className="font-normal text-white/60">
                  {' — '}
                  {nowPlayingTrack.artist}
                </span>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Spectrum Visualizer */}
      <Visualizer
        analyserNode={analyserNode}
        status={status}
        accentColor={station.accentColor}
        secondaryColor={station.secondaryColor}
        isMuted={isMuted}
        corsFallbackActive={corsFallbackActive}
      />

      {/* Interactive FM Frequency Dial Scale */}
      <FmTunerScale
        stations={stations}
        currentStation={station}
        onSelectStation={onSelectStation}
      />

      {/* Friendly Signal Lost Recovery Card */}
      {status === 'signal_lost' && (
        <div
          role="alert"
          className="rounded-2xl border border-[#ff3e6c]/40 bg-[#ff3e6c]/10 p-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-[#ff6b8f]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <h3 className="text-xs font-bold tracking-wider text-[#ff85a3] uppercase">
                Stream Unavailable
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-white/75">
                Could not reach the primary audio stream for {station.name}. You can switch to YouTube audio fallback or retry.
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onEnableYouTubeFallbackNow}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#ff2e93] px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
                >
                  <Tv className="h-3.5 w-3.5" aria-hidden="true" />
                  Use YouTube Audio
                </button>

                <button
                  type="button"
                  onClick={onRetryStation}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Retry
                </button>

                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:bg-white/12 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
                >
                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Settings
                </button>
              </div>

              {(attemptedUrl || errorDetail) && (
                <details className="mt-2.5 text-[11px] text-white/55">
                  <summary className="cursor-pointer select-none hover:text-white/80">
                    Technical details
                  </summary>
                  <div className="mt-1.5 space-y-1 rounded-xl bg-black/35 p-2.5 font-mono text-[10px]">
                    {attemptedUrl && <p className="break-all">URL: {attemptedUrl}</p>}
                    {errorDetail && <p className="text-[#ffb84d]">{errorDetail}</p>}
                  </div>
                </details>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Playback Timeline & Live Sync */}
      <div className="vice-surface rounded-2xl p-3.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLiveSync}
              aria-pressed={liveSyncEnabled}
              title="Sync to live 24/7 broadcast position (L)"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold tracking-wide transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
                liveSyncEnabled
                  ? 'border-[#05ffa1]/40 bg-[#05ffa1]/12 text-[#05ffa1]'
                  : 'border-white/15 bg-white/5 text-white/70 hover:text-white'
              }`}
            >
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              {liveSyncEnabled ? 'LIVE 24/7' : 'Go Live'}
            </button>

            <button
              type="button"
              onClick={onRestartFromBeginning}
              title="Play from 00:00"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/70 transition hover:border-white/20 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              From 00:00
            </button>
          </div>

          <div className="font-mono text-xs text-white/65 tabular-nums">
            <span className="font-semibold text-white">{formatTime(clampedTime)}</span>
            <span className="mx-1 text-white/35">/</span>
            <span>{formatTime(safeDuration)}</span>
          </div>
        </div>

        <div className="relative flex h-5 items-center">
          <div className="pointer-events-none absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-[width] duration-150"
              style={{
                width: `${progressPct}%`,
                background: `linear-gradient(90deg, ${station.accentColor}, ${station.secondaryColor})`,
              }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={safeDuration}
            step={1}
            value={clampedTime}
            onChange={(e) => onSeekTo(Number(e.target.value))}
            aria-label="Seek station playback position"
            className="vice-range relative z-10 w-full"
          />
        </div>
      </div>

      {/* Main Transport + Volume Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRandomStation}
            aria-label="Random station"
            title="Random station (R)"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/70 transition hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onPrevStation}
            aria-label="Previous station"
            title="Previous station (←)"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-white/85 transition hover:border-white/25 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
          >
            <SkipBack className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-label={isPlaying ? 'Pause radio' : 'Play radio'}
            title="Play / Pause (Space)"
            style={{
              background: `linear-gradient(135deg, ${station.accentColor}, ${station.secondaryColor})`,
              boxShadow: `0 8px 24px -4px ${station.accentColor}70`,
            }}
            className="flex h-12 w-14 cursor-pointer items-center justify-center rounded-2xl text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f0ff] active:scale-95"
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : isPlaying ? (
              <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onNextStation}
            aria-label="Next station"
            title="Next station (→)"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-white/85 transition hover:border-white/25 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
          >
            <SkipForward className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Volume Slider */}
        <div className="flex min-w-[160px] flex-1 items-center gap-2 sm:max-w-[220px]">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            title="Mute / Unmute (M)"
            className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
              isMuted
                ? 'border-[#ff3e6c]/45 bg-[#ff3e6c]/15 text-[#ff6b8f]'
                : 'border-white/10 bg-white/[0.04] text-white/75 hover:border-white/25 hover:text-white'
            }`}
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div className="relative flex h-5 flex-1 items-center">
            <div className="pointer-events-none absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${volumePct}%`,
                  background: `linear-gradient(90deg, ${station.secondaryColor}, ${station.accentColor})`,
                }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={isMuted ? 0 : volume}
              onChange={(e) => onSetVolume(Number(e.target.value))}
              aria-label="Master volume"
              className="vice-range relative z-10 w-full"
            />
          </div>

          <span className="w-9 text-right font-mono text-xs text-white/55 tabular-nums">
            {volumePct}%
          </span>
        </div>
      </div>

      {/* Expandable Seekable Station Tracklist */}
      <StationTracklist
        station={station}
        tracks={tracks}
        activeEntry={activeTimelineEntry}
        isPlaying={isPlaying}
        isOpen={isTracklistOpen}
        onToggleOpen={onToggleTracklist}
        onSeekToTrack={onSeekTo}
      />
    </section>
  );
}
