import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Database, Radio, Star } from 'lucide-react';
import { useRadioEngine } from './audio/useRadioEngine';
import { AudioSourceModal } from './components/AudioSourceModal';
import { MobileStationBar } from './components/MobileStationBar';
import { NowTunedHud } from './components/NowTunedHud';
import { PowerOnOverlay } from './components/PowerOnOverlay';
import { RadioWheel } from './components/RadioWheel';
import type { ActiveSourceMode } from './types/radio';

function getSourceBadge(mode: ActiveSourceMode): { label: string; classes: string } {
  switch (mode) {
    case 'static_audio':
      return {
        label: 'STATIC AUDIO',
        classes: 'border-[#05ffa1]/45 bg-[#05ffa1]/12 text-[#05ffa1]',
      };
    case 'youtube_fallback':
      return {
        label: 'YT PREVIEW',
        classes: 'border-[#ff2e93]/50 bg-[#ff2e93]/15 text-[#ff82be]',
      };
    case 'none':
    default:
      return {
        label: 'NO SIGNAL',
        classes: 'border-white/15 bg-white/5 text-white/60',
      };
  }
}

export function App() {
  const {
    stations,
    currentStation,
    status,
    activeSourceMode,
    isPoweredOn,
    isMuted,
    volume,
    liveSyncEnabled,
    currentTimeSec,
    durationSec,
    favorites,
    errorDetail,
    attemptedUrl,
    config,
    analyserNode,
    corsFallbackActive,
    powerOn,
    selectStation,
    nextStation,
    prevStation,
    togglePlayPause,
    toggleMute,
    setVolume,
    toggleLiveSync,
    restartFromBeginning,
    seekTo,
    toggleFavorite,
    updateConfig,
    retryStation,
    enableYouTubeFallbackNow,
  } = useRadioEngine();

  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [isSourceModalOpen, setIsSourceModalOpen] = useState(false);

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);
  const sourceBadge = getSourceBadge(activeSourceMode);

  // Global keyboard shortcuts for radio deck control
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isPoweredOn || isSourceModalOpen) return;

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      switch (event.key) {
        case 'ArrowLeft':
          event.preventDefault();
          prevStation();
          break;
        case 'ArrowRight':
          event.preventDefault();
          nextStation();
          break;
        case 'ArrowUp':
          event.preventDefault();
          setVolume(Math.min(1, Math.round((volume + 0.05) * 100) / 100));
          break;
        case 'ArrowDown':
          event.preventDefault();
          setVolume(Math.max(0, Math.round((volume - 0.05) * 100) / 100));
          break;
        case ' ':
          if (target?.tagName === 'BUTTON') return;
          event.preventDefault();
          if (event.shiftKey) {
            toggleMute();
          } else {
            togglePlayPause();
          }
          break;
        case 'm':
        case 'M':
          event.preventDefault();
          toggleMute();
          break;
        case 'f':
        case 'F':
          event.preventDefault();
          toggleFavorite(currentStation.id);
          break;
        case 'l':
        case 'L':
          event.preventDefault();
          toggleLiveSync();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentStation.id,
    isPoweredOn,
    isSourceModalOpen,
    nextStation,
    prevStation,
    setVolume,
    toggleFavorite,
    toggleLiveSync,
    toggleMute,
    togglePlayPause,
    volume,
  ]);

  const themeVars = {
    '--station-accent': currentStation.accentColor,
    '--station-secondary': currentStation.secondaryColor,
  } as CSSProperties;

  return (
    <div
      style={themeVars}
      className="relative min-h-screen overflow-x-hidden bg-[#090612] text-white"
    >
      {/* Dynamic Vice City Ambient Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="vice-ambient-orb-primary absolute -top-28 -left-24 h-[480px] w-[480px] rounded-full blur-3xl" />
        <div className="vice-ambient-orb-secondary absolute -right-24 -bottom-28 h-[520px] w-[520px] rounded-full blur-3xl" />
        <div className="vice-grid-floor absolute inset-x-0 bottom-0 h-64 opacity-40" />
        <div className="vice-scanlines absolute inset-0" />
      </div>

      {/* Main Shell */}
      <div className="relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col px-4 pt-4 pb-28 sm:px-6 lg:px-8 lg:pb-8">
        {/* Top Navigation Header */}
        <header className="vice-glass mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#ff2e93]/45 bg-gradient-to-br from-[#ff2e93]/25 to-[#00f0ff]/20 shadow-[0_0_20px_rgba(255,46,147,0.3)]">
              <Radio className="h-5 w-5 text-[#00f0ff]" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-black tracking-[0.14em] uppercase sm:text-lg">
                <span className="vice-text-gradient">Vice City FM</span>
              </h1>
              <p className="text-[11px] font-medium tracking-wider text-white/50 uppercase">
                GTA VI · 25 Stations · 24/7 Live Sync
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 font-mono text-[11px] font-bold tracking-wider ${sourceBadge.classes}`}
            >
              {sourceBadge.label}
            </span>

            <button
              type="button"
              onClick={() => setFavoritesOnly((prev) => !prev)}
              aria-pressed={favoritesOnly}
              className={`hidden sm:inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
                favoritesOnly
                  ? 'border-[#ffb84d]/60 bg-[#ffb84d]/20 text-[#ffb84d] shadow-[0_0_16px_rgba(255,184,77,0.25)]'
                  : 'border-white/12 bg-white/5 text-white/75 hover:border-white/25 hover:text-white'
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 ${favoritesOnly ? 'fill-[#ffb84d]' : ''}`}
                aria-hidden="true"
              />
              Favorites ({favorites.length})
            </button>

            <button
              type="button"
              onClick={() => setIsSourceModalOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#00f0ff]/40 bg-[#00f0ff]/12 px-3 py-1.5 text-xs font-semibold text-[#00f0ff] transition hover:bg-[#00f0ff]/22 focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
            >
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xs:inline">Audio Source /</span> R2 Setup
            </button>
          </div>
        </header>

        {/* Main Responsive Workspace */}
        <main className="flex flex-1 flex-col justify-center gap-5 lg:grid lg:grid-cols-[minmax(460px,1.05fr)_minmax(420px,0.95fr)] lg:items-center lg:gap-8">
          {/* Mobile Carousel + Drawer + Sticky Mini-Player */}
          <MobileStationBar
            stations={stations}
            currentStation={currentStation}
            status={status}
            favorites={favoriteSet}
            favoritesOnly={favoritesOnly}
            onToggleFavoritesOnly={() => setFavoritesOnly((prev) => !prev)}
            onSelectStation={selectStation}
            onTogglePlayPause={togglePlayPause}
            onNextStation={nextStation}
            onPrevStation={prevStation}
            onToggleFavorite={toggleFavorite}
          />

          {/* Desktop Circular GTA VI Radio Wheel */}
          <RadioWheel
            stations={stations}
            currentStation={currentStation}
            status={status}
            favorites={favoriteSet}
            favoritesOnly={favoritesOnly}
            onSelectStation={selectStation}
            onNextStation={nextStation}
            onPrevStation={prevStation}
          />

          {/* Now Tuned Station HUD */}
          <NowTunedHud
            station={currentStation}
            status={status}
            activeSourceMode={activeSourceMode}
            isMuted={isMuted}
            volume={volume}
            liveSyncEnabled={liveSyncEnabled}
            currentTimeSec={currentTimeSec}
            durationSec={durationSec}
            isFavorite={favoriteSet.has(currentStation.id)}
            errorDetail={errorDetail}
            attemptedUrl={attemptedUrl}
            analyserNode={analyserNode}
            corsFallbackActive={corsFallbackActive}
            onTogglePlayPause={togglePlayPause}
            onNextStation={nextStation}
            onPrevStation={prevStation}
            onToggleMute={toggleMute}
            onSetVolume={setVolume}
            onToggleLiveSync={toggleLiveSync}
            onRestartFromBeginning={restartFromBeginning}
            onSeekTo={seekTo}
            onToggleFavorite={() => toggleFavorite(currentStation.id)}
            onRetryStation={retryStation}
            onEnableYouTubeFallbackNow={enableYouTubeFallbackNow}
            onOpenAudioSourceModal={() => setIsSourceModalOpen(true)}
          />
        </main>
      </div>

      {/* First-Launch Ignition Overlay */}
      {!isPoweredOn && (
        <PowerOnOverlay
          stationCount={stations.length}
          initialStationName={currentStation.name}
          initialFrequency={currentStation.frequency}
          onPowerOn={() => {
            void powerOn();
          }}
        />
      )}

      {/* Runtime Audio Hosting & Fallback Modal */}
      <AudioSourceModal
        isOpen={isSourceModalOpen}
        config={config}
        activeSourceMode={activeSourceMode}
        corsFallbackActive={corsFallbackActive}
        onClose={() => setIsSourceModalOpen(false)}
        onSaveConfig={updateConfig}
      />
    </div>
  );
}

export default App;
