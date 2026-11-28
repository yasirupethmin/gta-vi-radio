import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { useRadioEngine } from './audio/useRadioEngine';
import { AudioSourceModal } from './components/AudioSourceModal';
import { HeaderBar } from './components/HeaderBar';
import { MobileMiniPlayer } from './components/MobileMiniPlayer';
import { NowPlayingDeck } from './components/NowPlayingDeck';
import { PowerOnOverlay } from './components/PowerOnOverlay';
import { ShortcutsModal } from './components/ShortcutsModal';
import { StationDirectory } from './components/StationDirectory';
import { getStationTracks } from './data/tracklists';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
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
    activeTimelineEntry,
    nowPlayingTrack,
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

  const [isSourceModalOpen, setIsSourceModalOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isTracklistOpen, setIsTracklistOpen] = useState(false);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isMainDeckVisible, setIsMainDeckVisible] = useState(true);

  const deckRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);
  const currentStationTracks = useMemo(
    () => getStationTracks(currentStation.id),
    [currentStation.id],
  );

  // Support optional ?station=<id|slug> deep-linking on initial load
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const stationParam = params.get('station');
    if (stationParam) {
      selectStation(stationParam);
    }
    // Intentionally run once on mount to honor deep link without locking user navigation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Capture PWA install prompt if browser supports it
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPromptEvent(event as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstallPromptEvent(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Observe whether the primary player card is visible on screen (for mobile mini-player)
  useEffect(() => {
    const el = deckRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsMainDeckVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.15 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isPoweredOn]);

  const isSleepTimerActive = sleepRemainingSec !== null;

  // Sleep timer countdown tick without recreating interval every second
  useEffect(() => {
    if (!isSleepTimerActive) return;

    const timerId = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev === null || prev <= 0) return null;
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [isSleepTimerActive]);

  // Pause playback cleanly when sleep timer hits zero
  useEffect(() => {
    if (sleepRemainingSec !== 0) return;
    setSleepRemainingSec(null);
    if (status === 'playing') {
      togglePlayPause();
    }
  }, [sleepRemainingSec, status, togglePlayPause]);

  const handleSetSleepTimer = useCallback((minutes: number | null) => {
    setSleepRemainingSec(minutes === null ? null : minutes * 60);
  }, []);

  const handleInstallPwa = useCallback(async () => {
    if (!installPromptEvent) return;
    try {
      await installPromptEvent.prompt();
      await installPromptEvent.userChoice;
    } finally {
      setInstallPromptEvent(null);
    }
  }, [installPromptEvent]);

  const handleRandomStation = useCallback(() => {
    if (stations.length <= 1) return;
    const candidates = stations.filter((s) => s.id !== currentStation.id);
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    if (picked) {
      selectStation(picked.id);
    }
  }, [currentStation.id, selectStation, stations]);

  // Global keyboard shortcuts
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

      if (event.key === '?') {
        event.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
        return;
      }

      if (isShortcutsOpen) return;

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
        case 'r':
        case 'R':
          event.preventDefault();
          handleRandomStation();
          break;
        case 't':
        case 'T':
          event.preventDefault();
          setIsTracklistOpen((prev) => !prev);
          break;
        case '/':
          event.preventDefault();
          searchInputRef.current?.focus();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentStation.id,
    handleRandomStation,
    isPoweredOn,
    isShortcutsOpen,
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
      className="relative min-h-screen overflow-x-hidden bg-[#07050d] text-white"
    >
      {/* Subtle Station-Tinted Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="vice-ambient-primary absolute -top-36 -left-32 h-[520px] w-[520px] rounded-full blur-3xl" />
        <div className="vice-ambient-secondary absolute -right-32 -bottom-36 h-[540px] w-[540px] rounded-full blur-3xl" />
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:pb-10">
        <HeaderBar
          stationCount={stations.length}
          status={status}
          sleepRemainingSec={sleepRemainingSec}
          canInstallPwa={installPromptEvent !== null}
          onSetSleepTimer={handleSetSleepTimer}
          onInstallPwa={() => {
            void handleInstallPwa();
          }}
          onOpenShortcuts={() => setIsShortcutsOpen(true)}
          onOpenSettings={() => setIsSourceModalOpen(true)}
        />

        <main className="grid flex-1 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(340px,0.92fr)] lg:gap-7">
          <NowPlayingDeck
            deckRef={deckRef}
            stations={stations}
            station={currentStation}
            tracks={currentStationTracks}
            activeTimelineEntry={activeTimelineEntry}
            nowPlayingTrack={nowPlayingTrack}
            isTracklistOpen={isTracklistOpen}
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
            onSelectStation={selectStation}
            onToggleTracklist={() => setIsTracklistOpen((prev) => !prev)}
            onTogglePlayPause={togglePlayPause}
            onNextStation={nextStation}
            onPrevStation={prevStation}
            onRandomStation={handleRandomStation}
            onToggleMute={toggleMute}
            onSetVolume={setVolume}
            onToggleLiveSync={toggleLiveSync}
            onRestartFromBeginning={restartFromBeginning}
            onSeekTo={seekTo}
            onToggleFavorite={() => toggleFavorite(currentStation.id)}
            onRetryStation={retryStation}
            onEnableYouTubeFallbackNow={enableYouTubeFallbackNow}
            onOpenSettings={() => setIsSourceModalOpen(true)}
          />

          <StationDirectory
            stations={stations}
            currentStation={currentStation}
            status={status}
            favorites={favoriteSet}
            searchInputRef={searchInputRef}
            onSelectStation={selectStation}
            onSelectStationTrack={(stationId, startTimeSec) =>
              selectStation(stationId, { startTimeSec })
            }
            onToggleFavorite={toggleFavorite}
          />
        </main>
      </div>

      {/* Mobile Floating Mini-Player (appears only when player deck scrolls off-screen) */}
      {isPoweredOn && (
        <MobileMiniPlayer
          visible={!isMainDeckVisible}
          station={currentStation}
          status={status}
          nowPlayingTrack={nowPlayingTrack}
          onScrollToPlayer={() =>
            deckRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
          onTogglePlayPause={togglePlayPause}
          onPrevStation={prevStation}
          onNextStation={nextStation}
        />
      )}

      {/* First-Launch Audio Ignition Screen */}
      {!isPoweredOn && (
        <PowerOnOverlay
          stationCount={stations.length}
          initialStation={currentStation}
          onPrevPreset={prevStation}
          onNextPreset={nextStation}
          onPowerOn={() => {
            void powerOn();
          }}
        />
      )}

      {/* Keyboard Shortcuts Reference Modal */}
      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

      {/* Audio Source & Fallback Settings Modal */}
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
