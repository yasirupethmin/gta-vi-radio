import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { STATIONS, getStationById } from '../data/stations';
import { getActiveTimelineEntry } from '../data/tracklists';
import type {
  ActiveSourceMode,
  AudioSourceConfig,
  PlaybackStatus,
  RadioStation,
  StationTrack,
} from '../types/radio';
import {
  buildStationAudioUrls,
  computeLiveOffsetSeconds,
  normalizeAudioBaseUrl,
} from './liveSync';
import {
  clearMediaSession,
  updateMediaPositionState,
  updateMediaSession,
} from './mediaSession';
import { playTuningStatic, unlockAudioContext } from './staticSfx';
import { YouTubeFallbackController } from './youtubeFallback';

export interface RadioEngineState {
  stations: RadioStation[];
  currentStation: RadioStation;
  currentIndex: number;
  status: PlaybackStatus;
  activeSourceMode: ActiveSourceMode;
  isPoweredOn: boolean;
  isMuted: boolean;
  volume: number;
  liveSyncEnabled: boolean;
  currentTimeSec: number;
  durationSec: number;
  favorites: string[];
  errorDetail: string | null;
  attemptedUrl: string | null;
  config: AudioSourceConfig;
  analyserNode: AnalyserNode | null;
  corsFallbackActive: boolean;
  activeTimelineEntry: StationTrack | null;
  nowPlayingTrack: StationTrack | null;
}

export interface RadioEngineActions {
  powerOn: () => Promise<void>;
  selectStation: (
    stationOrId: RadioStation | string,
    options?: { startTimeSec?: number },
  ) => void;
  nextStation: () => void;
  prevStation: () => void;
  togglePlayPause: () => void;
  toggleMute: () => void;
  setVolume: (vol: number) => void;
  toggleLiveSync: () => void;
  restartFromBeginning: () => void;
  seekTo: (seconds: number, options?: { keepLiveSync?: boolean }) => void;
  toggleFavorite: (stationId: string) => void;
  updateConfig: (partial: Partial<AudioSourceConfig>) => void;
  retryStation: () => void;
  enableYouTubeFallbackNow: () => void;
}

const STORAGE_KEYS = {
  config: 'gta_vi_radio_config',
  favorites: 'gta_vi_radio_favorites',
  volume: 'gta_vi_radio_volume',
  liveSync: 'gta_vi_radio_live_sync',
  lastStation: 'gta_vi_radio_last_station',
} as const;

const TUNING_INDICATOR_MS = 150;

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readStringStorage(key: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    // Support either raw string or JSON-encoded string
    if (raw.startsWith('"') && raw.endsWith('"')) {
      const parsed = JSON.parse(raw);
      return typeof parsed === 'string' ? parsed : fallback;
    }
    return raw;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function getDefaultConfig(): AudioSourceConfig {
  const envUrl =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_AUDIO_BASE_URL as string | undefined)
      : undefined;

  const defaults: AudioSourceConfig = {
    audioBaseUrl: normalizeAudioBaseUrl(envUrl || '/audio'),
    allowYouTubeFallback: false,
  };

  const saved = readStorage<Partial<AudioSourceConfig> | null>(STORAGE_KEYS.config, null);
  if (!saved || typeof saved !== 'object') {
    return defaults;
  }

  return {
    audioBaseUrl: normalizeAudioBaseUrl(saved.audioBaseUrl ?? defaults.audioBaseUrl),
    allowYouTubeFallback:
      typeof saved.allowYouTubeFallback === 'boolean'
        ? saved.allowYouTubeFallback
        : defaults.allowYouTubeFallback,
  };
}

function getInitialIndex(): number {
  const savedId = readStringStorage(STORAGE_KEYS.lastStation, STATIONS[0]?.id ?? '01');
  const idx = STATIONS.findIndex((s) => s.id === savedId);
  return idx >= 0 ? idx : 0;
}

function getInitialVolume(): number {
  const saved = readStorage<unknown>(STORAGE_KEYS.volume, 0.8);
  if (typeof saved === 'number' && Number.isFinite(saved)) {
    return Math.max(0, Math.min(1, saved));
  }
  return 0.8;
}

function getInitialLiveSync(): boolean {
  const saved = readStorage<unknown>(STORAGE_KEYS.liveSync, true);
  return typeof saved === 'boolean' ? saved : true;
}

function getInitialFavorites(): string[] {
  const saved = readStorage<unknown>(STORAGE_KEYS.favorites, []);
  if (!Array.isArray(saved)) return [];
  return saved.filter((id): id is string => typeof id === 'string');
}

function isCrossOriginUrl(url: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const parsed = new URL(url, window.location.href);
    return parsed.origin !== window.location.origin;
  } catch {
    return false;
  }
}

function createAudioElement(withCors: boolean): HTMLAudioElement {
  const audio = new Audio();
  audio.preload = 'auto';
  audio.setAttribute('playsinline', 'true');
  audio.setAttribute('webkit-playsinline', 'true');
  if (withCors) {
    audio.crossOrigin = 'anonymous';
  }
  return audio;
}

interface AudioCandidate {
  mode: 'cors' | 'plain';
  url: string;
}

export function useRadioEngine(): RadioEngineState & RadioEngineActions {
  const [currentIndex, setCurrentIndex] = useState<number>(getInitialIndex);
  const [status, setStatus] = useState<PlaybackStatus>('locked');
  const [activeSourceMode, setActiveSourceMode] = useState<ActiveSourceMode>('none');
  const [isPoweredOn, setIsPoweredOn] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [volume, setVolumeState] = useState<number>(getInitialVolume);
  const [liveSyncEnabled, setLiveSyncEnabled] = useState<boolean>(getInitialLiveSync);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [durationSec, setDurationSec] = useState<number>(
    () => STATIONS[getInitialIndex()]?.estimatedDurationSec ?? 3600,
  );
  const [favorites, setFavorites] = useState<string[]>(getInitialFavorites);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [attemptedUrl, setAttemptedUrl] = useState<string | null>(null);
  const [config, setConfig] = useState<AudioSourceConfig>(getDefaultConfig);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);
  const [corsFallbackActive, setCorsFallbackActive] = useState<boolean>(false);

  const currentStation = STATIONS[currentIndex] ?? STATIONS[0];

  // Mutable refs for race-free async playback callbacks
  const loadTokenRef = useRef<number>(0);
  const tuningTimerRef = useRef<number | null>(null);
  const isPoweredOnRef = useRef<boolean>(isPoweredOn);
  const statusRef = useRef<PlaybackStatus>(status);
  const volumeRef = useRef<number>(volume);
  const isMutedRef = useRef<boolean>(isMuted);
  const liveSyncRef = useRef<boolean>(liveSyncEnabled);
  const configRef = useRef<AudioSourceConfig>(config);
  const currentIndexRef = useRef<number>(currentIndex);
  const activeSourceModeRef = useRef<ActiveSourceMode>(activeSourceMode);
  const durationSecRef = useRef<number>(durationSec);

  // Audio elements & Web Audio graph refs
  const corsAudioRef = useRef<HTMLAudioElement | null>(null);
  const plainAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioElementRef = useRef<HTMLAudioElement | null>(null);
  const corsSourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const lastMediaPosUpdateRef = useRef<number>(0);
  const ytControllerRef = useRef<YouTubeFallbackController | null>(null);

  isPoweredOnRef.current = isPoweredOn;
  statusRef.current = status;
  volumeRef.current = volume;
  isMutedRef.current = isMuted;
  liveSyncRef.current = liveSyncEnabled;
  configRef.current = config;
  currentIndexRef.current = currentIndex;
  activeSourceModeRef.current = activeSourceMode;
  durationSecRef.current = durationSec;

  const clearTuningTimer = useCallback(() => {
    if (tuningTimerRef.current !== null) {
      window.clearTimeout(tuningTimerRef.current);
      tuningTimerRef.current = null;
    }
  }, []);

  const ensureAudioElements = useCallback(() => {
    if (typeof Audio === 'undefined') return null;
    if (!corsAudioRef.current) {
      corsAudioRef.current = createAudioElement(true);
    }
    if (!plainAudioRef.current) {
      plainAudioRef.current = createAudioElement(false);
    }
    corsAudioRef.current.volume = volumeRef.current;
    corsAudioRef.current.muted = isMutedRef.current;
    plainAudioRef.current.volume = volumeRef.current;
    plainAudioRef.current.muted = isMutedRef.current;
    return { corsAudio: corsAudioRef.current, plainAudio: plainAudioRef.current };
  }, []);

  const ensureCorsAnalyser = useCallback((): AnalyserNode | null => {
    const elements = ensureAudioElements();
    if (!elements) return null;

    if (analyserRef.current) {
      return analyserRef.current;
    }

    const ctx = unlockAudioContext();
    if (!ctx || typeof ctx.createMediaElementSource !== 'function') {
      return null;
    }

    try {
      const source = ctx.createMediaElementSource(elements.corsAudio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      corsSourceNodeRef.current = source;
      analyserRef.current = analyser;
      return analyser;
    } catch {
      return null;
    }
  }, [ensureAudioElements]);

  const stopStaticAudioElements = useCallback(() => {
    const stopOne = (el: HTMLAudioElement | null) => {
      if (!el) return;
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch {
        // Ignore cleanup errors
      }
    };
    stopOne(corsAudioRef.current);
    stopOne(plainAudioRef.current);
    activeAudioElementRef.current = null;
  }, []);

  const ensureYouTubeController = useCallback((): YouTubeFallbackController => {
    if (!ytControllerRef.current) {
      ytControllerRef.current = new YouTubeFallbackController();
    }
    return ytControllerRef.current;
  }, []);

  const stopAllPlayback = useCallback(() => {
    clearTuningTimer();
    stopStaticAudioElements();
    ytControllerRef.current?.stop();
  }, [clearTuningTimer, stopStaticAudioElements]);

  const startYouTubeFallback = useCallback(
    (
      station: RadioStation,
      token: number,
      lastFailedUrl: string,
      seekToSec?: number,
    ) => {
      const startSec =
        seekToSec !== undefined
          ? Math.max(0, Math.min(station.estimatedDurationSec, seekToSec))
          : liveSyncRef.current
            ? computeLiveOffsetSeconds(station.estimatedDurationSec)
            : 0;
      const yt = ensureYouTubeController();
      yt.setVolume(volumeRef.current * 100);
      if (isMutedRef.current) {
        yt.mute();
      } else {
        yt.unMute();
      }

      setActiveSourceMode('youtube_fallback');
      setAnalyserNode(null);
      setCorsFallbackActive(false);
      setErrorDetail(null);
      setAttemptedUrl(lastFailedUrl);
      setCurrentTimeSec(startSec);

      void yt.load(station.youtubeId, startSec, {
        onStatusChange: (ytStatus) => {
          if (token !== loadTokenRef.current) return;
          if (ytStatus === 'playing') {
            clearTuningTimer();
            setStatus('playing');
          } else if (ytStatus === 'paused') {
            setStatus('paused');
          } else if (ytStatus === 'loading') {
            setStatus((prev) => (prev === 'tuning' ? 'tuning' : 'loading'));
          }
        },
        onDuration: (dur) => {
          if (token !== loadTokenRef.current) return;
          if (Number.isFinite(dur) && dur > 0) {
            setDurationSec(dur);
          }
        },
        onError: (detail) => {
          if (token !== loadTokenRef.current) return;
          clearTuningTimer();
          setActiveSourceMode('none');
          setStatus('signal_lost');
          setErrorDetail(detail);
        },
      });
    },
    [clearTuningTimer, ensureYouTubeController],
  );

  const loadStation = useCallback(
    (
      station: RadioStation,
      options?: { playStatic?: boolean; seekToSec?: number },
    ) => {
      const token = ++loadTokenRef.current;
      stopAllPlayback();

      const shouldPlayStatic = options?.playStatic ?? true;
      if (shouldPlayStatic) {
        playTuningStatic(isMutedRef.current ? 0 : volumeRef.current);
      }

      const initialDuration = station.estimatedDurationSec || 3600;
      const initialSeek =
        options?.seekToSec !== undefined
          ? Math.max(0, Math.min(initialDuration, options.seekToSec))
          : liveSyncRef.current
            ? computeLiveOffsetSeconds(initialDuration)
            : 0;

      pendingSeekRef.current = initialSeek;
      setErrorDetail(null);
      setAttemptedUrl(null);
      setDurationSec(initialDuration);
      setCurrentTimeSec(initialSeek);
      setStatus('tuning');

      tuningTimerRef.current = window.setTimeout(() => {
        if (token !== loadTokenRef.current) return;
        setStatus((prev) => (prev === 'tuning' ? 'loading' : prev));
      }, TUNING_INDICATOR_MS);

      const elements = ensureAudioElements();
      if (!elements) {
        if (configRef.current.allowYouTubeFallback) {
          startYouTubeFallback(
            station,
            token,
            'HTML5 Audio unavailable',
            options?.seekToSec,
          );
        } else {
          clearTuningTimer();
          setActiveSourceMode('none');
          setStatus('signal_lost');
          setErrorDetail('HTML5 Audio is not supported in this environment.');
        }
        return;
      }

      const { opusUrl, m4aUrl } = buildStationAudioUrls(
        configRef.current.audioBaseUrl,
        station,
      );

      const candidates: AudioCandidate[] = [
        { mode: 'cors', url: opusUrl },
        { mode: 'cors', url: m4aUrl },
      ];

      // If hosted on an external origin without CORS headers, retry without crossOrigin
      // so audio plays cleanly with synthetic spectrum bars instead of failing silently.
      if (isCrossOriginUrl(opusUrl)) {
        candidates.push(
          { mode: 'plain', url: opusUrl },
          { mode: 'plain', url: m4aUrl },
        );
      }

      const tryCandidate = (candidateIdx: number) => {
        if (token !== loadTokenRef.current) return;

        if (candidateIdx >= candidates.length) {
          const finalAttemptUrl = m4aUrl;
          if (configRef.current.allowYouTubeFallback) {
            startYouTubeFallback(
              station,
              token,
              finalAttemptUrl,
              options?.seekToSec,
            );
          } else {
            clearTuningTimer();
            setActiveSourceMode('none');
            setAnalyserNode(null);
            setCorsFallbackActive(false);
            setStatus('signal_lost');
            setAttemptedUrl(finalAttemptUrl);
            setErrorDetail(
              `Station audio not found at ${opusUrl} or ${m4aUrl}. Host static audio files or enable YouTube preview fallback.`,
            );
          }
          return;
        }

        const candidate = candidates[candidateIdx];
        const audio =
          candidate.mode === 'cors' ? elements.corsAudio : elements.plainAudio;
        const otherAudio =
          candidate.mode === 'cors' ? elements.plainAudio : elements.corsAudio;

        try {
          otherAudio.pause();
          otherAudio.removeAttribute('src');
        } catch {
          // Ignore
        }

        let advanced = false;
        const advanceToNext = () => {
          if (advanced || token !== loadTokenRef.current) return;
          advanced = true;
          cleanupListeners();
          tryCandidate(candidateIdx + 1);
        };

        const applyPendingSeek = () => {
          if (pendingSeekRef.current === null) return;
          const target = pendingSeekRef.current;
          try {
            audio.currentTime = target;
            setCurrentTimeSec(target);
            if (audio.readyState >= 2 || Math.abs(audio.currentTime - target) < 2) {
              pendingSeekRef.current = null;
            }
          } catch {
            // Will retry on canplay
          }
        };

        const onLoadedMetadata = () => {
          if (token !== loadTokenRef.current) return;
          const dur =
            Number.isFinite(audio.duration) && audio.duration > 0
              ? audio.duration
              : initialDuration;
          setDurationSec(dur);

          if (liveSyncRef.current) {
            pendingSeekRef.current = computeLiveOffsetSeconds(dur);
          } else if (pendingSeekRef.current === null) {
            pendingSeekRef.current = 0;
          }
          applyPendingSeek();
        };

        const onCanPlay = () => {
          if (token !== loadTokenRef.current) return;
          applyPendingSeek();
        };

        const onPlaying = () => {
          if (token !== loadTokenRef.current) return;
          clearTuningTimer();
          activeAudioElementRef.current = audio;
          setActiveSourceMode('static_audio');
          setAttemptedUrl(candidate.url);
          setErrorDetail(null);

          if (candidate.mode === 'cors') {
            setAnalyserNode(analyserRef.current);
            setCorsFallbackActive(false);
          } else {
            setAnalyserNode(null);
            setCorsFallbackActive(true);
          }

          setStatus('playing');
        };

        const onPause = () => {
          if (token !== loadTokenRef.current) return;
          if (!audio.ended && activeAudioElementRef.current === audio) {
            setStatus('paused');
          }
        };

        const onWaiting = () => {
          if (token !== loadTokenRef.current) return;
          if (activeAudioElementRef.current === audio) {
            setStatus((prev) => (prev === 'tuning' ? 'tuning' : 'loading'));
          }
        };

        const onTimeUpdate = () => {
          if (token !== loadTokenRef.current) return;
          if (activeAudioElementRef.current !== audio) return;
          const time = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
          const dur =
            Number.isFinite(audio.duration) && audio.duration > 0
              ? audio.duration
              : durationSecRef.current;
          setCurrentTimeSec(time);
          setDurationSec(dur);

          const now = Date.now();
          if (now - lastMediaPosUpdateRef.current >= 1000) {
            lastMediaPosUpdateRef.current = now;
            updateMediaPositionState(dur, time);
          }
        };

        const onEnded = () => {
          if (token !== loadTokenRef.current) return;
          // 24/7 radio loop
          try {
            audio.currentTime = 0;
            void audio.play().catch(() => {});
          } catch {
            // Ignore
          }
        };

        const onError = () => {
          advanceToNext();
        };

        const cleanupListeners = () => {
          audio.removeEventListener('loadedmetadata', onLoadedMetadata);
          audio.removeEventListener('canplay', onCanPlay);
          audio.removeEventListener('playing', onPlaying);
          audio.removeEventListener('pause', onPause);
          audio.removeEventListener('waiting', onWaiting);
          audio.removeEventListener('timeupdate', onTimeUpdate);
          audio.removeEventListener('ended', onEnded);
          audio.removeEventListener('error', onError);
        };

        audio.addEventListener('loadedmetadata', onLoadedMetadata);
        audio.addEventListener('canplay', onCanPlay);
        audio.addEventListener('playing', onPlaying);
        audio.addEventListener('pause', onPause);
        audio.addEventListener('waiting', onWaiting);
        audio.addEventListener('timeupdate', onTimeUpdate);
        audio.addEventListener('ended', onEnded);
        audio.addEventListener('error', onError);

        // Attach AnalyserNode before starting playback on the CORS audio element
        if (candidate.mode === 'cors') {
          ensureCorsAnalyser();
        }

        // Ensure AudioContext is resumed if wired to Web Audio
        const ctx = unlockAudioContext();
        if (ctx && ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }

        activeAudioElementRef.current = audio;
        setAttemptedUrl(candidate.url);
        audio.volume = volumeRef.current;
        audio.muted = isMutedRef.current;
        audio.src = candidate.url;
        audio.load();

        const playResult = audio.play();
        if (playResult && typeof playResult.then === 'function') {
          playResult.catch((err: unknown) => {
            if (token !== loadTokenRef.current) return;
            const errName = err instanceof Error ? err.name : '';
            if (errName === 'AbortError') return;
            if (errName === 'NotAllowedError') {
              clearTuningTimer();
              activeAudioElementRef.current = audio;
              setActiveSourceMode('static_audio');
              setStatus('paused');
              return;
            }
            // Format/network/CORS rejection before or alongside 'error' event
            advanceToNext();
          });
        }
      };

      tryCandidate(0);
    },
    [
      clearTuningTimer,
      ensureAudioElements,
      ensureCorsAnalyser,
      startYouTubeFallback,
      stopAllPlayback,
    ],
  );

  const powerOn = useCallback(async () => {
    const ctx = unlockAudioContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Continue with HTML5 audio even if Web Audio resume rejects
      }
    }

    setIsPoweredOn(true);
    isPoweredOnRef.current = true;
    const station = STATIONS[currentIndexRef.current] ?? STATIONS[0];
    const presetSeek =
      !liveSyncRef.current && pendingSeekRef.current !== null
        ? pendingSeekRef.current
        : undefined;
    loadStation(station, { playStatic: true, seekToSec: presetSeek });
  }, [loadStation]);

  const seekTo = useCallback(
    (seconds: number, options?: { keepLiveSync?: boolean }) => {
      const dur = durationSecRef.current > 0 ? durationSecRef.current : 3600;
      const clamped = Math.max(0, Math.min(dur, Number.isFinite(seconds) ? seconds : 0));
      pendingSeekRef.current = clamped;
      setCurrentTimeSec(clamped);

      if (!options?.keepLiveSync && liveSyncRef.current) {
        liveSyncRef.current = false;
        setLiveSyncEnabled(false);
        writeStorage(STORAGE_KEYS.liveSync, false);
      }

      if (activeSourceModeRef.current === 'youtube_fallback') {
        ytControllerRef.current?.seekTo(clamped);
        pendingSeekRef.current = null;
      } else if (activeAudioElementRef.current) {
        try {
          activeAudioElementRef.current.currentTime = clamped;
          pendingSeekRef.current = null;
        } catch {
          // Will apply when ready
        }
      }

      updateMediaPositionState(dur, clamped);
    },
    [],
  );

  const selectStation = useCallback(
    (
      stationOrId: RadioStation | string,
      options?: { startTimeSec?: number },
    ) => {
      const targetId = typeof stationOrId === 'string' ? stationOrId : stationOrId.id;
      let idx = STATIONS.findIndex((s) => s.id === targetId || s.slug === targetId);
      if (idx < 0 && typeof stationOrId === 'string') {
        const byId = getStationById(targetId);
        if (byId) {
          idx = STATIONS.findIndex((s) => s.id === byId.id);
        }
      }
      if (idx < 0) return;

      const station = STATIONS[idx];
      const hasExplicitSeek =
        options?.startTimeSec !== undefined && Number.isFinite(options.startTimeSec);
      const targetSeekSec = hasExplicitSeek
        ? Math.max(0, Math.min(station.estimatedDurationSec, options.startTimeSec!))
        : undefined;

      if (hasExplicitSeek) {
        liveSyncRef.current = false;
        setLiveSyncEnabled(false);
        writeStorage(STORAGE_KEYS.liveSync, false);
      }

      const isSameStation = currentIndexRef.current === idx;
      currentIndexRef.current = idx;
      setCurrentIndex(idx);
      writeStorage(STORAGE_KEYS.lastStation, station.id);

      if (isPoweredOnRef.current) {
        unlockAudioContext();
        if (
          isSameStation &&
          hasExplicitSeek &&
          statusRef.current !== 'signal_lost' &&
          activeSourceModeRef.current !== 'none'
        ) {
          seekTo(targetSeekSec!, { keepLiveSync: true });
          const activeAudio = activeAudioElementRef.current;
          if (activeAudio && activeAudio.paused) {
            void activeAudio
              .play()
              .then(() => setStatus('playing'))
              .catch(() => {});
          } else if (
            activeSourceModeRef.current === 'youtube_fallback' &&
            statusRef.current === 'paused'
          ) {
            ytControllerRef.current?.play();
            setStatus('playing');
          }
        } else {
          loadStation(station, { playStatic: true, seekToSec: targetSeekSec });
        }
      } else {
        setDurationSec(station.estimatedDurationSec);
        pendingSeekRef.current = targetSeekSec ?? null;
        setCurrentTimeSec(targetSeekSec ?? 0);
      }
    },
    [loadStation, seekTo],
  );

  const nextStation = useCallback(() => {
    const nextIdx = (currentIndexRef.current + 1) % STATIONS.length;
    selectStation(STATIONS[nextIdx]);
  }, [selectStation]);

  const prevStation = useCallback(() => {
    const prevIdx = (currentIndexRef.current - 1 + STATIONS.length) % STATIONS.length;
    selectStation(STATIONS[prevIdx]);
  }, [selectStation]);

  const togglePlayPause = useCallback(() => {
    if (!isPoweredOnRef.current) {
      void powerOn();
      return;
    }

    unlockAudioContext();

    if (activeSourceModeRef.current === 'youtube_fallback') {
      const yt = ytControllerRef.current;
      if (!yt) return;
      if (statusRef.current === 'playing') {
        yt.pause();
        setStatus('paused');
      } else {
        yt.play();
        setStatus('playing');
      }
      return;
    }

    const audio = activeAudioElementRef.current;
    if (!audio || statusRef.current === 'signal_lost') {
      const station = STATIONS[currentIndexRef.current] ?? STATIONS[0];
      loadStation(station, { playStatic: true });
      return;
    }

    if (audio.paused) {
      const ctx = unlockAudioContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      void audio
        .play()
        .then(() => {
          setStatus('playing');
        })
        .catch(() => {
          setStatus('paused');
        });
    } else {
      audio.pause();
      setStatus('paused');
    }
  }, [loadStation, powerOn]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next;
      if (corsAudioRef.current) corsAudioRef.current.muted = next;
      if (plainAudioRef.current) plainAudioRef.current.muted = next;
      if (ytControllerRef.current) {
        if (next) ytControllerRef.current.mute();
        else ytControllerRef.current.unMute();
      }
      return next;
    });
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.8));
    volumeRef.current = clamped;
    setVolumeState(clamped);
    writeStorage(STORAGE_KEYS.volume, clamped);

    if (corsAudioRef.current) corsAudioRef.current.volume = clamped;
    if (plainAudioRef.current) plainAudioRef.current.volume = clamped;
    ytControllerRef.current?.setVolume(clamped * 100);

    if (clamped > 0 && isMutedRef.current) {
      isMutedRef.current = false;
      setIsMuted(false);
      if (corsAudioRef.current) corsAudioRef.current.muted = false;
      if (plainAudioRef.current) plainAudioRef.current.muted = false;
      ytControllerRef.current?.unMute();
    }
  }, []);

  const toggleLiveSync = useCallback(() => {
    setLiveSyncEnabled((prev) => {
      const next = !prev;
      liveSyncRef.current = next;
      writeStorage(STORAGE_KEYS.liveSync, next);

      if (next && isPoweredOnRef.current) {
        const dur =
          durationSecRef.current > 0
            ? durationSecRef.current
            : (STATIONS[currentIndexRef.current]?.estimatedDurationSec ?? 3600);
        const liveOffset = computeLiveOffsetSeconds(dur);
        seekTo(liveOffset, { keepLiveSync: true });
      }
      return next;
    });
  }, [seekTo]);

  const restartFromBeginning = useCallback(() => {
    liveSyncRef.current = false;
    setLiveSyncEnabled(false);
    writeStorage(STORAGE_KEYS.liveSync, false);
    seekTo(0);
  }, [seekTo]);

  const toggleFavorite = useCallback((stationId: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(stationId);
      const next = exists ? prev.filter((id) => id !== stationId) : [...prev, stationId];
      writeStorage(STORAGE_KEYS.favorites, next);
      return next;
    });
  }, []);

  const retryStation = useCallback(() => {
    if (!isPoweredOnRef.current) {
      void powerOn();
      return;
    }
    const station = STATIONS[currentIndexRef.current] ?? STATIONS[0];
    loadStation(station, { playStatic: true });
  }, [loadStation, powerOn]);

  const updateConfig = useCallback(
    (partial: Partial<AudioSourceConfig>) => {
      const prevConfig = configRef.current;
      const nextConfig: AudioSourceConfig = {
        audioBaseUrl:
          partial.audioBaseUrl !== undefined
            ? normalizeAudioBaseUrl(partial.audioBaseUrl)
            : prevConfig.audioBaseUrl,
        allowYouTubeFallback:
          partial.allowYouTubeFallback !== undefined
            ? partial.allowYouTubeFallback
            : prevConfig.allowYouTubeFallback,
      };

      configRef.current = nextConfig;
      setConfig(nextConfig);
      writeStorage(STORAGE_KEYS.config, nextConfig);

      const baseUrlChanged = nextConfig.audioBaseUrl !== prevConfig.audioBaseUrl;
      const fallbackTurnedOn =
        nextConfig.allowYouTubeFallback &&
        !prevConfig.allowYouTubeFallback &&
        statusRef.current === 'signal_lost';

      if (isPoweredOnRef.current && (baseUrlChanged || fallbackTurnedOn)) {
        const station = STATIONS[currentIndexRef.current] ?? STATIONS[0];
        loadStation(station, { playStatic: false });
      }
    },
    [loadStation],
  );

  const enableYouTubeFallbackNow = useCallback(() => {
    const nextConfig: AudioSourceConfig = {
      ...configRef.current,
      allowYouTubeFallback: true,
    };
    configRef.current = nextConfig;
    setConfig(nextConfig);
    writeStorage(STORAGE_KEYS.config, nextConfig);

    if (!isPoweredOnRef.current) {
      setIsPoweredOn(true);
      isPoweredOnRef.current = true;
    }

    const token = ++loadTokenRef.current;
    stopAllPlayback();
    const station = STATIONS[currentIndexRef.current] ?? STATIONS[0];
    startYouTubeFallback(station, token, attemptedUrl ?? 'Static audio unavailable');
  }, [attemptedUrl, startYouTubeFallback, stopAllPlayback]);

  // Poll YouTube player position when YouTube fallback is active
  useEffect(() => {
    if (activeSourceMode !== 'youtube_fallback' || status !== 'playing') {
      return;
    }

    const intervalId = window.setInterval(() => {
      const yt = ytControllerRef.current;
      if (!yt) return;
      const t = yt.getCurrentTime();
      const d = yt.getDuration();
      const effectiveDur = d > 0 ? d : durationSecRef.current;
      if (d > 0) setDurationSec(d);
      setCurrentTimeSec(t);
      updateMediaPositionState(effectiveDur, t);
    }, 500);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [activeSourceMode, status]);

  const activeTimelineEntry = useMemo(
    () => getActiveTimelineEntry(currentStation.id, currentTimeSec),
    [currentStation.id, currentTimeSec],
  );
  const nowPlayingTrack =
    activeTimelineEntry && activeTimelineEntry.kind === 'track'
      ? activeTimelineEntry
      : null;

  // Sync native OS MediaSession metadata & lock-screen controls
  useEffect(() => {
    if (!isPoweredOn) return;

    updateMediaSession(
      currentStation,
      status === 'playing',
      {
        onPlay: () => {
          if (statusRef.current !== 'playing') {
            togglePlayPause();
          }
        },
        onPause: () => {
          if (statusRef.current === 'playing') {
            togglePlayPause();
          }
        },
        onPrev: prevStation,
        onNext: nextStation,
        onSeekTo: seekTo,
      },
      nowPlayingTrack,
    );
  }, [
    currentStation,
    isPoweredOn,
    nextStation,
    nowPlayingTrack,
    prevStation,
    seekTo,
    status,
    togglePlayPause,
  ]);

  // Clean up audio & YouTube fallback resources on unmount
  useEffect(() => {
    return () => {
      loadTokenRef.current += 1;
      clearTuningTimer();
      stopStaticAudioElements();
      ytControllerRef.current?.destroy();
      ytControllerRef.current = null;
      clearMediaSession();
    };
  }, [clearTuningTimer, stopStaticAudioElements]);

  return {
    stations: STATIONS,
    currentStation,
    currentIndex,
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
  };
}
