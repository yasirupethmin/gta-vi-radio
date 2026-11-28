import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ListMusic, Search, X } from 'lucide-react';
import type { RadioStation, StationTrack } from '../types/radio';
import { formatTime } from './StationArtwork';

interface StationTracklistProps {
  station: RadioStation;
  tracks: readonly StationTrack[];
  activeEntry: StationTrack | null;
  isPlaying: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  onSeekToTrack: (startTimeSec: number) => void;
}

function getKindBadge(kind: StationTrack['kind'], rawLabel: string): string | null {
  switch (kind) {
    case 'intro':
      return 'Intro';
    case 'segment':
      return 'Segment';
    case 'placeholder':
      return rawLabel;
    default:
      return null;
  }
}

function getSummaryLabel(tracks: readonly StationTrack[]): string {
  if (tracks.length === 0) return 'No tracks';
  const identifiedCount = tracks.filter((t) => t.kind === 'track').length;
  const segmentCount = tracks.filter((t) => t.kind === 'segment').length;

  if (identifiedCount === tracks.length) {
    return `${identifiedCount} songs`;
  }
  if (identifiedCount === 0 && segmentCount > 0) {
    return `${segmentCount} segments`;
  }
  if (identifiedCount > 0) {
    return `${identifiedCount} songs · ${tracks.length} total`;
  }
  return `${tracks.length} tracks`;
}

/**
 * Expandable seekable tracklist panel for the active station.
 */
export function StationTracklist({
  station,
  tracks,
  activeEntry,
  isPlaying,
  isOpen,
  onToggleOpen,
  onSeekToTrack,
}: StationTracklistProps) {
  const [filterQuery, setFilterQuery] = useState('');

  useEffect(() => {
    setFilterQuery('');
  }, [station.id]);

  const normalizedQuery = filterQuery.trim().toLowerCase();

  const visibleTracks = useMemo(() => {
    if (!normalizedQuery) return tracks;
    return tracks.filter((entry) => {
      return (
        entry.title.toLowerCase().includes(normalizedQuery) ||
        (entry.artist ?? '').toLowerCase().includes(normalizedQuery) ||
        entry.rawLabel.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [normalizedQuery, tracks]);

  const summaryLabel = useMemo(() => getSummaryLabel(tracks), [tracks]);

  return (
    <div className="vice-surface overflow-hidden rounded-2xl">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        aria-controls="station-tracklist-panel"
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
      >
        <div className="flex min-w-0 items-center gap-2">
          <ListMusic
            className="h-4 w-4 shrink-0"
            style={{ color: station.accentColor }}
            aria-hidden="true"
          />
          <span className="text-xs font-bold tracking-wide text-white uppercase">
            Tracklist
          </span>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-white/60">
            {summaryLabel}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-white/55">
          <span className="hidden sm:inline">{isOpen ? 'Hide' : 'Browse & seek'}</span>
          {isOpen ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </div>
      </button>

      {isOpen && (
        <div
          id="station-tracklist-panel"
          className="border-t border-white/8 px-3 pt-2.5 pb-3"
        >
          {tracks.length >= 12 && (
            <div className="relative mb-2.5">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-white/35"
                aria-hidden="true"
              />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder={`Filter ${station.name} tracklist...`}
                aria-label="Filter station tracklist"
                className="w-full rounded-xl border border-white/10 bg-black/35 py-1.5 pr-8 pl-8 text-xs text-white placeholder:text-white/35 focus:border-[#00f0ff]/60 focus:outline-none"
              />
              {filterQuery && (
                <button
                  type="button"
                  onClick={() => setFilterQuery('')}
                  aria-label="Clear tracklist filter"
                  className="absolute top-1/2 right-2 flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-white/50 hover:text-white"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {visibleTracks.length === 0 ? (
            <p className="py-5 text-center text-xs text-white/50">
              No tracks match &ldquo;{filterQuery.trim()}&rdquo;
            </p>
          ) : (
            <div
              role="list"
              aria-label={`${station.name} tracklist`}
              className="max-h-64 space-y-1 overflow-y-auto pr-1"
            >
              {visibleTracks.map((entry) => {
                const isActive = activeEntry?.index === entry.index;
                const badge = getKindBadge(entry.kind, entry.rawLabel);
                const isIdentified = entry.kind === 'track';

                return (
                  <button
                    key={`${entry.index}-${entry.startTimeSec}`}
                    type="button"
                    role="listitem"
                    onClick={() => onSeekToTrack(entry.startTimeSec)}
                    style={
                      isActive
                        ? {
                            borderColor: `${station.accentColor}55`,
                            backgroundColor: `${station.accentColor}16`,
                          }
                        : undefined
                    }
                    className={`group flex w-full cursor-pointer items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
                      isActive
                        ? 'text-white'
                        : 'border-transparent bg-white/[0.02] hover:border-white/10 hover:bg-white/[0.05]'
                    }`}
                  >
                    <span
                      className="w-12 shrink-0 font-mono text-[11px] font-semibold tabular-nums"
                      style={{
                        color: isActive ? station.accentColor : 'rgba(255,255,255,0.45)',
                      }}
                    >
                      {formatTime(entry.startTimeSec)}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-xs ${
                          isIdentified
                            ? 'font-semibold text-white'
                            : 'font-medium text-white/60 italic'
                        }`}
                      >
                        {entry.title}
                      </p>
                      {entry.artist && (
                        <p className="truncate text-[11px] text-white/55">
                          {entry.artist}
                        </p>
                      )}
                    </div>

                    {badge && (
                      <span className="shrink-0 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-white/50">
                        {badge}
                      </span>
                    )}

                    {isActive && isPlaying && (
                      <span
                        aria-hidden="true"
                        className="flex shrink-0 items-end gap-0.5"
                      >
                        <span
                          className="animate-eq-1 h-2.5 w-0.5 rounded-full"
                          style={{ backgroundColor: station.accentColor }}
                        />
                        <span
                          className="animate-eq-2 h-3 w-0.5 rounded-full"
                          style={{ backgroundColor: station.secondaryColor }}
                        />
                        <span
                          className="animate-eq-3 h-2 w-0.5 rounded-full"
                          style={{ backgroundColor: station.accentColor }}
                        />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
