import { Loader2, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import type { PlaybackStatus, RadioStation, StationTrack } from '../types/radio';
import { StationArtwork, getStatusMeta } from './StationArtwork';

interface MobileMiniPlayerProps {
  visible: boolean;
  station: RadioStation;
  status: PlaybackStatus;
  nowPlayingTrack: StationTrack | null;
  onScrollToPlayer: () => void;
  onTogglePlayPause: () => void;
  onPrevStation: () => void;
  onNextStation: () => void;
}

/**
 * Floating compact bottom mini-player visible only on mobile/tablet when the user
 * scrolls down into the station list, avoiding duplicate on-screen controls.
 */
export function MobileMiniPlayer({
  visible,
  station,
  status,
  nowPlayingTrack,
  onScrollToPlayer,
  onTogglePlayPause,
  onPrevStation,
  onNextStation,
}: MobileMiniPlayerProps) {
  if (!visible) return null;

  const isPlaying = status === 'playing';
  const isLoading = status === 'tuning' || status === 'loading';
  const statusMeta = getStatusMeta(status);

  return (
    <div
      role="region"
      aria-label="Mini radio player"
      className="lg:hidden fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40"
    >
      <div className="vice-card mx-auto flex max-w-xl items-center justify-between gap-2.5 rounded-2xl px-3 py-2 shadow-2xl">
        <button
          type="button"
          onClick={onScrollToPlayer}
          aria-label={`Jump to player for ${station.name}`}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
        >
          <div
            className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border"
            style={{ borderColor: `${station.accentColor}66` }}
          >
            <StationArtwork station={station} className="h-full w-full" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${statusMeta.isLivePulse ? 'animate-pulse' : ''}`}
                style={{ backgroundColor: statusMeta.dotColor }}
              />
              <span
                className="font-mono text-[10px] font-bold"
                style={{ color: station.accentColor }}
              >
                {station.frequency}
              </span>
            </div>
            <p className="truncate text-sm font-bold text-white">
              {station.name}
            </p>
            {nowPlayingTrack && (
              <p className="truncate text-[11px] text-white/60">
                {nowPlayingTrack.title}
                {nowPlayingTrack.artist ? ` — ${nowPlayingTrack.artist}` : ''}
              </p>
            )}
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onPrevStation}
            aria-label="Previous station"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/80 active:scale-95"
          >
            <SkipBack className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-label={isPlaying ? 'Pause radio' : 'Play radio'}
            style={{
              background: `linear-gradient(135deg, ${station.accentColor}, ${station.secondaryColor})`,
            }}
            className="flex h-9 w-10 cursor-pointer items-center justify-center rounded-xl text-white shadow-md active:scale-95"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : isPlaying ? (
              <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
            ) : (
              <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onNextStation}
            aria-label="Next station"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/80 active:scale-95"
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
