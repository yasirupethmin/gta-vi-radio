import {
  AlertTriangle,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Settings2,
  SkipBack,
  SkipForward,
  Star,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ActiveSourceMode,
  PlaybackStatus,
  RadioStation,
} from '../types/radio';
import { StationArtwork, formatTime, getStatusMeta } from './StationArtwork';
import { Visualizer } from './Visualizer';

interface NowTunedHudProps {
  station: RadioStation;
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
  onTogglePlayPause: () => void;
  onNextStation: () => void;
  onPrevStation: () => void;
  onToggleMute: () => void;
  onSetVolume: (volume: number) => void;
  onToggleLiveSync: () => void;
  onRestartFromBeginning: () => void;
  onSeekTo: (seconds: number) => void;
  onToggleFavorite: () => void;
  onRetryStation: () => void;
  onEnableYouTubeFallbackNow: () => void;
  onOpenAudioSourceModal: () => void;
}

const KEYBOARD_SHORTCUTS = [
  { key: '← / →', label: 'Tune' },
  { key: 'Space', label: 'Play / Pause' },
  { key: '↑ / ↓', label: 'Volume' },
  { key: 'F', label: 'Favorite' },
  { key: 'L', label: 'Live Sync' },
] as const;

/**
 * Primary "Now Tuned" station HUD card displaying artwork, metadata, live spectrum
 * visualizer, 24/7 sync timeline, transport controls, and Signal Lost recovery.
 */
export function NowTunedHud({
  station,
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
  onTogglePlayPause,
  onNextStation,
  onPrevStation,
  onToggleMute,
  onSetVolume,
  onToggleLiveSync,
  onRestartFromBeginning,
  onSeekTo,
  onToggleFavorite,
  onRetryStation,
  onEnableYouTubeFallbackNow,
  onOpenAudioSourceModal,
}: NowTunedHudProps) {
  const statusMeta = getStatusMeta(status);
  const safeDuration =
    durationSec > 0 ? durationSec : Math.max(1, station.estimatedDurationSec);
  const clampedTime = Math.min(Math.max(0, currentTimeSec), safeDuration);
  const progressPct = Math.min(100, Math.max(0, (clampedTime / safeDuration) * 100));
  const volumePct = Math.round((isMuted ? 0 : volume) * 100);
  const isPlaying = status === 'playing';

  return (
    <section
      aria-label="Now Tuned Station HUD"
      className="vice-glass vice-station-glow relative flex flex-col gap-4 overflow-hidden rounded-3xl p-5 sm:p-6"
    >
      {/* Top accent strip */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 transition-all duration-500"
        style={{
          background: `linear-gradient(90deg, ${station.accentColor}, ${station.secondaryColor})`,
        }}
      />

      {/* Station Header: Artwork + Identity + Favorite */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div
          className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border shadow-xl sm:h-28 sm:w-28"
          style={{
            borderColor: `${station.accentColor}77`,
            boxShadow: `0 0 28px ${station.accentColor}30`,
          }}
        >
          <StationArtwork
            station={station}
            className="h-full w-full"
            iconClassName="h-10 w-10"
            isSpinning={isPlaying}
          />
          <span className="absolute top-1.5 left-1.5 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-sm">
            #{String(station.stationNumber).padStart(2, '0')}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold tracking-wider"
              style={{
                borderColor: `${station.secondaryColor}66`,
                backgroundColor: `${station.secondaryColor}18`,
                color: station.secondaryColor,
              }}
            >
              {station.frequency}
            </span>

            <span className="rounded-full border border-white/12 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-white/80">
              {station.genre}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-[0.16em] uppercase ${statusMeta.badgeClasses}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${statusMeta.isLivePulse ? 'animate-pulse' : ''}`}
                style={{ backgroundColor: statusMeta.dotColor }}
              />
              {statusMeta.label}
            </span>
          </div>

          <div className="mt-2 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-2xl font-black tracking-tight text-white sm:text-3xl">
                {station.name}
              </h2>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/68 sm:text-sm">
                {station.tagline}
              </p>
            </div>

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
              className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
                isFavorite
                  ? 'border-[#ffb84d]/60 bg-[#ffb84d]/20 text-[#ffb84d] shadow-[0_0_18px_rgba(255,184,77,0.3)]'
                  : 'border-white/12 bg-white/5 text-white/60 hover:border-white/25 hover:text-white'
              }`}
            >
              <Star
                className={`h-5 w-5 ${isFavorite ? 'fill-[#ffb84d]' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>

      {/* Spectrum Visualizer */}
      <Visualizer
        analyserNode={analyserNode}
        status={status}
        accentColor={station.accentColor}
        secondaryColor={station.secondaryColor}
        isMuted={isMuted}
        corsFallbackActive={corsFallbackActive}
      />

      {/* Signal Lost Resilient Recovery Banner */}
      {status === 'signal_lost' && (
        <div
          role="alert"
          className="rounded-2xl border border-[#ff3e6c]/45 bg-gradient-to-br from-[#ff3e6c]/15 via-[#180a16]/90 to-[#0d0818]/95 p-4 shadow-[0_0_24px_rgba(255,62,108,0.18)]"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-[#ff5c85]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold tracking-[0.18em] text-[#ff5c85] uppercase">
                  Signal Lost // Static Audio Unreachable
                </h3>
                <span className="font-mono text-[10px] text-white/55 uppercase">
                  Mode: {activeSourceMode}
                </span>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-white/80">
                Static <code className="font-mono text-[#00f0ff]">.opus</code> /{' '}
                <code className="font-mono text-[#00f0ff]">.m4a</code> files haven&apos;t been
                hosted at the configured base URL yet, or the station file could not be fetched.
              </p>

              {attemptedUrl && (
                <p className="mt-1.5 truncate rounded-lg border border-white/10 bg-black/45 px-2.5 py-1 font-mono text-[11px] text-white/70">
                  Attempted: {attemptedUrl}
                </p>
              )}

              {errorDetail && (
                <p className="mt-1 text-[11px] text-[#ffb84d]/90">{errorDetail}</p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onOpenAudioSourceModal}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#00f0ff]/45 bg-[#00f0ff]/15 px-3 py-1.5 text-xs font-semibold text-[#00f0ff] transition hover:bg-[#00f0ff]/25 focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
                >
                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Configure R2 / Archive.org URL
                </button>

                <button
                  type="button"
                  onClick={onEnableYouTubeFallbackNow}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#ff2e93]/45 bg-[#ff2e93]/18 px-3 py-1.5 text-xs font-semibold text-[#ff82be] transition hover:bg-[#ff2e93]/28 focus-visible:outline-2 focus-visible:outline-[#ff2e93]"
                >
                  <Tv className="h-3.5 w-3.5" aria-hidden="true" />
                  Enable YouTube Preview Fallback
                </button>

                <button
                  type="button"
                  onClick={onRetryStation}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Retry Signal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Playback Progress, Live 24/7 Sync Toggle & Restart 00:00 */}
      <div className="vice-glass-panel rounded-2xl p-3.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLiveSync}
              aria-pressed={liveSyncEnabled}
              title="Toggle Live 24/7 Sync vs 00:00 Mode (L)"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
                liveSyncEnabled
                  ? 'border-[#05ffa1]/50 bg-[#05ffa1]/15 text-[#05ffa1] shadow-[0_0_12px_rgba(5,255,161,0.2)]'
                  : 'border-[#ffb84d]/45 bg-[#ffb84d]/15 text-[#ffb84d]'
              }`}
            >
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              {liveSyncEnabled ? 'LIVE 24/7' : '00:00 MODE'}
            </button>

            <button
              type="button"
              onClick={onRestartFromBeginning}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/75 transition hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Restart 00:00
            </button>
          </div>

          <div className="font-mono text-xs text-white/75 tabular-nums">
            <span className="font-semibold text-white">{formatTime(clampedTime)}</span>
            <span className="mx-1 text-white/35">/</span>
            <span>{formatTime(safeDuration)}</span>
          </div>
        </div>

        {/* Neon Scrub Slider */}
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
            aria-label="Seek station broadcast position"
            className="vice-slider relative z-10 w-full"
          />
        </div>
      </div>

      {/* Main Transport + Volume Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onPrevStation}
            aria-label="Previous station"
            title="Previous station (Left Arrow)"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-white/5 text-white/85 transition hover:border-white/30 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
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
              boxShadow: `0 0 26px ${station.accentColor}55`,
            }}
            className="flex h-12 w-14 cursor-pointer items-center justify-center rounded-2xl text-white transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f0ff] active:scale-95"
          >
            {isPlaying ? (
              <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onNextStation}
            aria-label="Next station"
            title="Next station (Right Arrow)"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-white/5 text-white/85 transition hover:border-white/30 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
          >
            <SkipForward className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Volume Slider & Mute */}
        <div className="flex min-w-[175px] flex-1 items-center gap-2.5 sm:max-w-[240px]">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            title="Mute / Unmute (M)"
            className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
              isMuted
                ? 'border-[#ff3e6c]/50 bg-[#ff3e6c]/15 text-[#ff5c85]'
                : 'border-white/12 bg-white/5 text-white/80 hover:border-white/25 hover:text-white'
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
              className="vice-slider relative z-10 w-full"
            />
          </div>

          <span className="w-9 text-right font-mono text-xs text-white/65 tabular-nums">
            {volumePct}%
          </span>
        </div>
      </div>

      {/* Keyboard Shortcut Strip */}
      <div className="hidden sm:flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-3 text-[11px] text-white/50">
        <span className="font-semibold tracking-widest uppercase text-white/40">
          Deck Controls
        </span>
        <div className="flex flex-wrap items-center gap-3">
          {KEYBOARD_SHORTCUTS.map((item) => (
            <span key={item.key} className="inline-flex items-center gap-1.5">
              <kbd className="rounded-md border border-white/15 bg-white/7 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white/85">
                {item.key}
              </kbd>
              <span>{item.label}</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
