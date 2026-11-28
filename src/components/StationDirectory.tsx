import { useMemo, useState, type RefObject } from 'react';
import { Music2, Search, Star, X } from 'lucide-react';
import {
  STATION_CATEGORIES,
  formatDurationCompact,
  getStationCategory,
  type StationCategoryId,
} from '../data/stationHelpers';
import { searchTracksAcrossStations } from '../data/tracklists';
import type { PlaybackStatus, RadioStation } from '../types/radio';
import { StationArtwork, formatTime } from './StationArtwork';

interface StationDirectoryProps {
  stations: RadioStation[];
  currentStation: RadioStation;
  status: PlaybackStatus;
  favorites: ReadonlySet<string>;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  onSelectStation: (stationId: string) => void;
  onSelectStationTrack: (stationId: string, startTimeSec: number) => void;
  onToggleFavorite: (stationId: string) => void;
}

/**
 * Unified searchable & category-filterable 25-station browser + cross-station
 * song/artist search for desktop and mobile.
 */
export function StationDirectory({
  stations,
  currentStation,
  status,
  favorites,
  searchInputRef,
  onSelectStation,
  onSelectStationTrack,
  onToggleFavorite,
}: StationDirectoryProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<StationCategoryId>('all');

  const isPlaying = status === 'playing';
  const normalizedQuery = query.trim().toLowerCase();

  const categoryAllowedIds = useMemo(() => {
    if (activeCategory === 'all') return undefined;
    if (activeCategory === 'favorites') return favorites;
    return new Set(
      stations
        .filter((station) => getStationCategory(station) === activeCategory)
        .map((station) => station.id),
    );
  }, [activeCategory, favorites, stations]);

  const filteredStations = useMemo(() => {
    return stations.filter((station) => {
      if (categoryAllowedIds && !categoryAllowedIds.has(station.id)) {
        return false;
      }

      if (!normalizedQuery) return true;

      return (
        station.name.toLowerCase().includes(normalizedQuery) ||
        station.genre.toLowerCase().includes(normalizedQuery) ||
        station.frequency.toLowerCase().includes(normalizedQuery) ||
        station.tagline.toLowerCase().includes(normalizedQuery) ||
        String(station.stationNumber).padStart(2, '0').includes(normalizedQuery)
      );
    });
  }, [categoryAllowedIds, normalizedQuery, stations]);

  const trackSearchResult = useMemo(() => {
    if (!normalizedQuery) return { hits: [], totalCount: 0 };
    return searchTracksAcrossStations(query, categoryAllowedIds, 40);
  }, [categoryAllowedIds, normalizedQuery, query]);

  const hasFilters = activeCategory !== 'all' || normalizedQuery.length > 0;
  const hasAnyResults =
    filteredStations.length > 0 || trackSearchResult.hits.length > 0;

  return (
    <section
      aria-label="Station Directory"
      className="vice-card flex flex-col overflow-hidden rounded-3xl p-4 sm:p-5"
    >
      {/* Top Bar: Title + Search */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <h2 className="text-sm font-bold tracking-wide text-white uppercase">
            Stations
          </h2>
          <span className="font-mono text-xs text-white/45">
            {filteredStations.length === stations.length && !normalizedQuery
              ? stations.length
              : `${filteredStations.length} / ${stations.length}`}
          </span>
          {normalizedQuery && trackSearchResult.totalCount > 0 && (
            <span className="rounded-full border border-[#00f0ff]/30 bg-[#00f0ff]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#66f6ff]">
              {trackSearchResult.totalCount}{' '}
              {trackSearchResult.totalCount === 1 ? 'track' : 'tracks'}
            </span>
          )}
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveCategory('all');
            }}
            className="cursor-pointer text-xs font-medium text-[#00f0ff] transition hover:underline"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Search Box */}
      <div className="relative mt-3">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/40"
          aria-hidden="true"
        />
        <input
          ref={searchInputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search station, song, artist, genre, or FM..."
          aria-label="Search radio stations"
          className="w-full rounded-xl border border-white/10 bg-black/35 py-2.5 pr-10 pl-10 text-sm text-white placeholder:text-white/40 transition focus:border-[#00f0ff]/60 focus:bg-black/50 focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-white/50 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border border-white/12 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-white/40 sm:inline-block"
          >
            /
          </kbd>
        )}
      </div>

      {/* Genre & Favorites Filter Pills */}
      <div
        role="tablist"
        aria-label="Filter stations by genre or favorites"
        className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1"
      >
        {STATION_CATEGORIES.map((category) => {
          const isSelected = activeCategory === category.id;
          const isFavTab = category.id === 'favorites';

          return (
            <button
              key={category.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveCategory(category.id)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
                isSelected
                  ? isFavTab
                    ? 'border-[#ffb84d]/50 bg-[#ffb84d]/15 text-[#ffb84d]'
                    : 'border-white/25 bg-white text-[#07050d] font-semibold'
                  : 'border-white/10 bg-white/[0.03] text-white/65 hover:border-white/20 hover:text-white'
              }`}
            >
              {isFavTab && (
                <Star
                  className={`h-3 w-3 ${
                    isSelected ? 'fill-[#ffb84d] text-[#ffb84d]' : ''
                  }`}
                  aria-hidden="true"
                />
              )}
              <span>{category.label}</span>
              {isFavTab && (
                <span className="font-mono text-[10px] opacity-75">
                  {favorites.size}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable Station List & Cross-Station Track Results */}
      <div className="mt-3 space-y-3 lg:max-h-[455px] lg:overflow-y-auto lg:pr-1">
        {!hasAnyResults ? (
          <div className="vice-surface rounded-2xl px-4 py-10 text-center">
            <p className="text-sm font-medium text-white/75">
              {activeCategory === 'favorites' && favorites.size === 0
                ? 'No favorite stations yet'
                : 'No stations or tracks match your filter'}
            </p>
            <p className="mt-1 text-xs text-white/45">
              {activeCategory === 'favorites' && favorites.size === 0
                ? 'Tap the star icon on any station to pin it here.'
                : 'Try searching another station, song, artist, genre, or FM frequency.'}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveCategory('all');
                }}
                className="mt-3 inline-flex cursor-pointer items-center rounded-xl border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15"
              >
                Show all stations
              </button>
            )}
          </div>
        ) : (
          <>
            {filteredStations.length > 0 && (
              <div
                role="listbox"
                aria-label="Radio station channels"
                className="space-y-1.5"
              >
                {filteredStations.map((station) => {
                  const isActive = station.id === currentStation.id;
                  const isFav = favorites.has(station.id);

                  return (
                    <div
                      key={station.id}
                      data-station-id={station.id}
                      style={
                        isActive
                          ? {
                              borderColor: `${station.accentColor}66`,
                              backgroundColor: `${station.accentColor}14`,
                            }
                          : undefined
                      }
                      className={`group flex items-center gap-3 rounded-2xl border p-2 transition ${
                        isActive
                          ? 'shadow-sm'
                          : 'border-transparent bg-white/[0.025] hover:border-white/10 hover:bg-white/[0.055]'
                      }`}
                    >
                      <button
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => onSelectStation(station.id)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left focus-visible:outline-none"
                      >
                        {/* Thumbnail + Playing Equalizer Indicator */}
                        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/10">
                          <StationArtwork
                            station={station}
                            className="h-full w-full"
                            iconClassName="h-5 w-5"
                          />
                          {isActive && isPlaying && (
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 flex items-end justify-center gap-0.5 bg-black/50 p-2"
                            >
                              <span
                                className="animate-eq-1 h-3.5 w-1 rounded-full"
                                style={{ backgroundColor: station.accentColor }}
                              />
                              <span
                                className="animate-eq-2 h-4 w-1 rounded-full"
                                style={{ backgroundColor: station.secondaryColor }}
                              />
                              <span
                                className="animate-eq-3 h-2.5 w-1 rounded-full"
                                style={{ backgroundColor: station.accentColor }}
                              />
                            </div>
                          )}
                        </div>

                        {/* Metadata */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-white">
                              {station.name}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-white/35">
                              #{String(station.stationNumber).padStart(2, '0')}
                            </span>
                          </div>

                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-white/55">
                            <span
                              className="shrink-0 font-mono font-semibold"
                              style={{
                                color: isActive
                                  ? station.accentColor
                                  : 'rgba(255,255,255,0.75)',
                              }}
                            >
                              {station.frequency}
                            </span>
                            <span className="text-white/25">·</span>
                            <span className="truncate">{station.genre}</span>
                            <span className="hidden sm:inline text-white/25">·</span>
                            <span className="hidden sm:inline shrink-0 font-mono text-[11px] text-white/40">
                              {formatDurationCompact(station.estimatedDurationSec)}
                            </span>
                          </div>
                        </div>
                      </button>

                      {/* Favorite Button */}
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(station.id)}
                        aria-pressed={isFav}
                        aria-label={
                          isFav
                            ? `Remove ${station.name} from favorites`
                            : `Add ${station.name} to favorites`
                        }
                        className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
                          isFav
                            ? 'text-[#ffb84d] hover:bg-[#ffb84d]/12'
                            : 'text-white/35 opacity-80 hover:bg-white/8 hover:text-white group-hover:opacity-100'
                        }`}
                      >
                        <Star
                          className={`h-4 w-4 ${isFav ? 'fill-[#ffb84d]' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {normalizedQuery && trackSearchResult.hits.length > 0 && (
              <div
                role="region"
                aria-label="Matching songs and artists"
                className="space-y-1.5"
              >
                <div className="flex items-center justify-between px-1 pt-1">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-white/50 uppercase">
                    <Music2 className="h-3.5 w-3.5 text-[#00f0ff]" aria-hidden="true" />
                    Matching Songs & Artists
                  </span>
                  {trackSearchResult.totalCount > trackSearchResult.hits.length && (
                    <span className="font-mono text-[10px] text-white/40">
                      Showing {trackSearchResult.hits.length} of{' '}
                      {trackSearchResult.totalCount}
                    </span>
                  )}
                </div>

                {trackSearchResult.hits.map(({ station, track }) => (
                  <button
                    key={`${station.id}-${track.index}-${track.startTimeSec}`}
                    type="button"
                    onClick={() =>
                      onSelectStationTrack(station.id, track.startTimeSec)
                    }
                    className="group flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-transparent bg-white/[0.025] px-3 py-2 text-left transition hover:border-white/12 hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
                  >
                    <span
                      className="shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold"
                      style={{
                        backgroundColor: `${station.accentColor}20`,
                        color: station.accentColor,
                      }}
                    >
                      {station.frequency}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">
                        {track.title}
                        {track.artist && (
                          <span className="font-normal text-white/60">
                            {' — '}
                            {track.artist}
                          </span>
                        )}
                      </p>
                      <p className="truncate text-[11px] text-white/45">
                        {station.name}
                      </p>
                    </div>

                    <span className="shrink-0 font-mono text-[11px] text-white/45 tabular-nums group-hover:text-white/80">
                      {formatTime(track.startTimeSec)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
