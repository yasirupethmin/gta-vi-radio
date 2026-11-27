import { useEffect, useRef, useState } from 'react';
import {
  ChevronUp,
  ListMusic,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Star,
  X,
} from 'lucide-react';
import type { PlaybackStatus, RadioStation } from '../types/radio';
import { StationArtwork, getStatusMeta } from './StationArtwork';

interface MobileStationBarProps {
  stations: RadioStation[];
  currentStation: RadioStation;
  status: PlaybackStatus;
  favorites: ReadonlySet<string>;
  favoritesOnly: boolean;
  onToggleFavoritesOnly: () => void;
  onSelectStation: (stationId: string) => void;
  onTogglePlayPause: () => void;
  onNextStation: () => void;
  onPrevStation: () => void;
  onToggleFavorite: (stationId: string) => void;
}

/**
 * Mobile & tablet station navigation: thumb-friendly horizontal carousel,
 * Favorites filter pill, expandable 25-station drawer, and sticky bottom mini-player.
 */
export function MobileStationBar({
  stations,
  currentStation,
  status,
  favorites,
  favoritesOnly,
  onToggleFavoritesOnly,
  onSelectStation,
  onTogglePlayPause,
  onNextStation,
  onPrevStation,
  onToggleFavorite,
}: MobileStationBarProps) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const visibleStations = favoritesOnly
    ? stations.filter((s) => favorites.has(s.id))
    : stations;

  const statusMeta = getStatusMeta(status);
  const isPlaying = status === 'playing';

  // Keep active station card scrolled into view in the horizontal strip
  useEffect(() => {
    const container = carouselRef.current;
    if (!container) return;
    const activeCard = container.querySelector<HTMLElement>(
      `[data-station-id="${currentStation.id}"]`,
    );
    if (activeCard) {
      activeCard.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [currentStation.id]);

  return (
    <div className="lg:hidden">
      {/* Carousel Header + Favorites Filter + Drawer Trigger */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold tracking-[0.18em] text-white/70 uppercase">
            FM Dial
          </span>
          <button
            type="button"
            onClick={onToggleFavoritesOnly}
            aria-pressed={favoritesOnly}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
              favoritesOnly
                ? 'border-[#ffb84d]/60 bg-[#ffb84d]/20 text-[#ffb84d]'
                : 'border-white/12 bg-white/5 text-white/70 hover:text-white'
            }`}
          >
            <Star
              className={`h-3 w-3 ${favoritesOnly ? 'fill-[#ffb84d]' : ''}`}
              aria-hidden="true"
            />
            Favorites ({favorites.size})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setIsDrawerOpen(true)}
          aria-expanded={isDrawerOpen}
          aria-label="Open all 25 stations drawer"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#00f0ff]/35 bg-[#00f0ff]/10 px-3 py-1 text-[11px] font-semibold text-[#00f0ff] transition hover:bg-[#00f0ff]/20 focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
        >
          <ListMusic className="h-3.5 w-3.5" aria-hidden="true" />
          All {stations.length}
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Horizontal Thumb-Friendly Station Carousel */}
      {visibleStations.length === 0 ? (
        <div className="vice-glass-panel rounded-2xl p-4 text-center text-xs text-white/65">
          No favorite stations starred yet. Tap the star icon on any station to pin it here.
        </div>
      ) : (
        <div
          ref={carouselRef}
          role="listbox"
          aria-label="Scrollable radio stations"
          className="no-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1"
        >
          {visibleStations.map((station) => {
            const isActive = station.id === currentStation.id;
            const isFav = favorites.has(station.id);

            return (
              <button
                key={station.id}
                type="button"
                role="option"
                aria-selected={isActive}
                data-station-id={station.id}
                onClick={() => onSelectStation(station.id)}
                style={{
                  borderColor: isActive
                    ? station.accentColor
                    : 'rgba(255, 255, 255, 0.1)',
                  boxShadow: isActive
                    ? `0 0 18px ${station.accentColor}40`
                    : undefined,
                }}
                className={`vice-glass-panel relative flex w-40 shrink-0 snap-center cursor-pointer items-center gap-2.5 rounded-2xl border p-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
                  isActive ? 'bg-[#170f2e]/95' : 'opacity-85 hover:opacity-100'
                }`}
              >
                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/15">
                  <StationArtwork
                    station={station}
                    className="h-full w-full"
                    iconClassName="h-5 w-5"
                    isSpinning={isActive && isPlaying}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="font-mono text-[10px] font-bold"
                      style={{ color: station.accentColor }}
                    >
                      {station.frequency}
                    </span>
                    {isFav && (
                      <Star
                        className="h-3 w-3 shrink-0 fill-[#ffb84d] text-[#ffb84d]"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs font-bold text-white">
                    {station.name}
                  </p>
                  <p className="truncate text-[10px] text-white/55">
                    #{String(station.stationNumber).padStart(2, '0')} · {station.genre}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Slide-Up 25-Station Drawer */}
      {isDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="All 25 Vice City radio stations"
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm"
        >
          <button
            type="button"
            aria-label="Close station drawer"
            onClick={() => setIsDrawerOpen(false)}
            className="flex-1 cursor-default"
          />

          <div className="vice-glass flex max-h-[82vh] flex-col rounded-t-3xl border-t border-white/15 px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-white/25" />

            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black tracking-wide text-white uppercase">
                  All {stations.length} Stations
                </h2>
                <p className="text-xs text-white/55">
                  Tap any channel to tune instantaneously
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleFavoritesOnly}
                  aria-pressed={favoritesOnly}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                    favoritesOnly
                      ? 'border-[#ffb84d]/60 bg-[#ffb84d]/20 text-[#ffb84d]'
                      : 'border-white/12 bg-white/5 text-white/75'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${favoritesOnly ? 'fill-[#ffb84d]' : ''}`}
                    aria-hidden="true"
                  />
                  Favs
                </button>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  aria-label="Close drawer"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-white/5 text-white/80 hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="space-y-2 overflow-y-auto pr-1">
              {visibleStations.map((station) => {
                const isActive = station.id === currentStation.id;
                const isFav = favorites.has(station.id);

                return (
                  <div
                    key={station.id}
                    className={`flex items-center gap-3 rounded-2xl border p-2.5 transition ${
                      isActive
                        ? 'bg-[#1a1133]/95'
                        : 'border-white/8 bg-white/[0.03] hover:bg-white/[0.07]'
                    }`}
                    style={{
                      borderColor: isActive ? station.accentColor : undefined,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectStation(station.id);
                        setIsDrawerOpen(false);
                      }}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                    >
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/15">
                        <StationArtwork
                          station={station}
                          className="h-full w-full"
                          iconClassName="h-5 w-5"
                          isSpinning={isActive && isPlaying}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-white/55">
                            #{String(station.stationNumber).padStart(2, '0')}
                          </span>
                          <span
                            className="font-mono text-[11px] font-bold"
                            style={{ color: station.accentColor }}
                          >
                            {station.frequency}
                          </span>
                        </div>
                        <p className="truncate text-sm font-bold text-white">
                          {station.name}
                        </p>
                        <p className="truncate text-xs text-white/55">{station.genre}</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(station.id)}
                      aria-label={
                        isFav
                          ? `Remove ${station.name} from favorites`
                          : `Add ${station.name} to favorites`
                      }
                      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/65 hover:text-white"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          isFav ? 'fill-[#ffb84d] text-[#ffb84d]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Persistent Sticky Bottom Mini-Player Bar */}
      <div
        role="region"
        aria-label="Mobile sticky radio player"
        className="vice-glass fixed inset-x-0 bottom-0 z-30 border-t border-white/15 px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-label={`Open station list, currently tuned to ${currentStation.name}`}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
          >
            <div
              className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border"
              style={{ borderColor: currentStation.accentColor }}
            >
              <StationArtwork
                station={currentStation}
                className="h-full w-full"
                iconClassName="h-5 w-5"
                isSpinning={isPlaying}
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-bold tracking-wider uppercase ${statusMeta.badgeClasses}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      statusMeta.isLivePulse ? 'animate-pulse' : ''
                    }`}
                    style={{ backgroundColor: statusMeta.dotColor }}
                  />
                  {statusMeta.label}
                </span>
                <span className="font-mono text-[10px] font-bold text-white/65">
                  {currentStation.frequency}
                </span>
              </div>
              <p className="mt-0.5 truncate text-sm font-extrabold text-white">
                {currentStation.name}
              </p>
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onPrevStation}
              aria-label="Previous station"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-white/5 text-white/85 active:scale-95"
            >
              <SkipBack className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onTogglePlayPause}
              aria-label={isPlaying ? 'Pause radio' : 'Play radio'}
              style={{
                background: `linear-gradient(135deg, ${currentStation.accentColor}, ${currentStation.secondaryColor})`,
              }}
              className="flex h-10 w-11 cursor-pointer items-center justify-center rounded-xl text-white shadow-lg active:scale-95"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
              ) : (
                <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onNextStation}
              aria-label="Next station"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-white/5 text-white/85 active:scale-95"
            >
              <SkipForward className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
