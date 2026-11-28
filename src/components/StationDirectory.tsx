import { useMemo, useState, type RefObject } from 'react';
import { Search, Star, X } from 'lucide-react';
import {
  STATION_CATEGORIES,
  formatDurationCompact,
  getStationCategory,
  type StationCategoryId,
} from '../data/stationHelpers';
import type { PlaybackStatus, RadioStation } from '../types/radio';
import { StationArtwork } from './StationArtwork';

interface StationDirectoryProps {
  stations: RadioStation[];
  currentStation: RadioStation;
  status: PlaybackStatus;
  favorites: ReadonlySet<string>;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  onSelectStation: (stationId: string) => void;
  onToggleFavorite: (stationId: string) => void;
}

/**
 * Unified searchable & category-filterable 25-station browser for desktop and mobile.
 */
export function StationDirectory({
  stations,
  currentStation,
  status,
  favorites,
  searchInputRef,
  onSelectStation,
  onToggleFavorite,
}: StationDirectoryProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<StationCategoryId>('all');

  const isPlaying = status === 'playing';
  const normalizedQuery = query.trim().toLowerCase();

  const filteredStations = useMemo(() => {
    return stations.filter((station) => {
      if (activeCategory === 'favorites' && !favorites.has(station.id)) {
        return false;
      }
      if (
        activeCategory !== 'all' &&
        activeCategory !== 'favorites' &&
        getStationCategory(station) !== activeCategory
      ) {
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
  }, [activeCategory, favorites, normalizedQuery, stations]);

  const hasFilters = activeCategory !== 'all' || normalizedQuery.length > 0;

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
            {filteredStations.length === stations.length
              ? stations.length
              : `${filteredStations.length} / ${stations.length}`}
          </span>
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
          placeholder="Search station, genre, or FM..."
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

      {/* Scrollable Station List */}
      <div
        role="listbox"
        aria-label="Radio station channels"
        className="mt-3 space-y-1.5 lg:max-h-[455px] lg:overflow-y-auto lg:pr-1"
      >
        {filteredStations.length === 0 ? (
          <div className="vice-surface rounded-2xl px-4 py-10 text-center">
            <p className="text-sm font-medium text-white/75">
              {activeCategory === 'favorites' && favorites.size === 0
                ? 'No favorite stations yet'
                : 'No stations match your filter'}
            </p>
            <p className="mt-1 text-xs text-white/45">
              {activeCategory === 'favorites' && favorites.size === 0
                ? 'Tap the star icon on any station to pin it here.'
                : 'Try searching another genre, name, or FM frequency.'}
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
          filteredStations.map((station) => {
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
                        style={{ color: isActive ? station.accentColor : 'rgba(255,255,255,0.75)' }}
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
          })
        )}
      </div>
    </section>
  );
}
