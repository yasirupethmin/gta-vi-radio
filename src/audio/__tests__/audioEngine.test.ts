import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STATIONS } from '../../data/stations';
import {
  buildStationAudioUrls,
  computeLiveOffsetSeconds,
  formatTime,
} from '../liveSync';
import { updateMediaPositionState, updateMediaSession } from '../mediaSession';
import { playTuningStatic, unlockAudioContext } from '../staticSfx';
import { useRadioEngine } from '../useRadioEngine';

describe('liveSync helpers', () => {
  it('computes deterministic live offset modulo duration', () => {
    expect(computeLiveOffsetSeconds(3600, 3_605_000)).toBe(5);
    expect(computeLiveOffsetSeconds(100, 250_900)).toBe(50);
    expect(computeLiveOffsetSeconds(0, 100_000)).toBe(0);
    expect(computeLiveOffsetSeconds(-10, 100_000)).toBe(0);
    expect(computeLiveOffsetSeconds(Number.NaN, 100_000)).toBe(0);
  });

  it('formats MM:SS and HH:MM:SS cleanly', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(65)).toBe('01:05');
    expect(formatTime(3599)).toBe('59:59');
    expect(formatTime(3600)).toBe('01:00:00');
    expect(formatTime(3661)).toBe('01:01:01');
    expect(formatTime(-5)).toBe('00:00');
    expect(formatTime(Number.NaN)).toBe('00:00');
  });

  it('normalizes baseUrl and builds exact station audio URLs', () => {
    const station = STATIONS[0];
    expect(buildStationAudioUrls('', station)).toEqual({
      opusUrl: `/audio/${station.audioSources.opusFile}`,
      m4aUrl: `/audio/${station.audioSources.m4aFile}`,
    });
    expect(buildStationAudioUrls('https://cdn.example.com/radio///', station)).toEqual({
      opusUrl: `https://cdn.example.com/radio/${station.audioSources.opusFile}`,
      m4aUrl: `https://cdn.example.com/radio/${station.audioSources.m4aFile}`,
    });
  });
});

describe('staticSfx', () => {
  it('fails gracefully when AudioContext is unavailable', () => {
    expect(() => unlockAudioContext()).not.toThrow();
    expect(() => playTuningStatic(0.5)).not.toThrow();
  });

  it('creates bandpass-filtered white noise burst when AudioContext exists', () => {
    const startMock = vi.fn();
    const stopMock = vi.fn();
    const connectMock = vi.fn();
    const setValueAtTimeMock = vi.fn();
    const linearRampMock = vi.fn();
    const expRampMock = vi.fn();
    const resumeMock = vi.fn().mockResolvedValue(undefined);

    class MockAudioContext {
      state = 'suspended';
      sampleRate = 44100;
      currentTime = 1.0;
      destination = {};
      resume = resumeMock;
      createBuffer = vi.fn((_ch: number, len: number) => ({
        getChannelData: () => new Float32Array(len),
      }));
      createBufferSource = vi.fn(() => ({
        buffer: null,
        connect: connectMock,
        start: startMock,
        stop: stopMock,
        onended: null,
      }));
      createBiquadFilter = vi.fn(() => ({
        type: 'lowpass',
        frequency: { setValueAtTime: setValueAtTimeMock },
        Q: { setValueAtTime: setValueAtTimeMock },
        connect: connectMock,
      }));
      createGain = vi.fn(() => ({
        gain: {
          setValueAtTime: setValueAtTimeMock,
          linearRampToValueAtTime: linearRampMock,
          exponentialRampToValueAtTime: expRampMock,
        },
        connect: connectMock,
      }));
    }

    vi.stubGlobal('AudioContext', MockAudioContext);
    const ctx = unlockAudioContext();
    expect(ctx).not.toBeNull();
    expect(resumeMock).toHaveBeenCalled();

    playTuningStatic(0.6);
    expect(startMock).toHaveBeenCalled();
    expect(stopMock).toHaveBeenCalledWith(1.15);
    expect(setValueAtTimeMock).toHaveBeenCalledWith(1800, 1.0);
    expect(setValueAtTimeMock).toHaveBeenCalledWith(0.8, 1.0);

    vi.unstubAllGlobals();
  });
});

describe('mediaSession', () => {
  it('updates navigator.mediaSession metadata, playbackState, and handlers', () => {
    const setActionHandler = vi.fn();
    const setPositionState = vi.fn();

    Object.defineProperty(navigator, 'mediaSession', {
      configurable: true,
      value: {
        metadata: null,
        playbackState: 'none',
        setActionHandler,
        setPositionState,
      },
    });

    class MockMediaMetadata {
      title: string;
      artist: string;
      album: string;
      artwork: Array<{ src: string }>;
      constructor(init: { title: string; artist: string; album: string; artwork: Array<{ src: string }> }) {
        this.title = init.title;
        this.artist = init.artist;
        this.album = init.album;
        this.artwork = init.artwork;
      }
    }
    vi.stubGlobal('MediaMetadata', MockMediaMetadata);

    const onPlay = vi.fn();
    const onPause = vi.fn();
    const onPrev = vi.fn();
    const onNext = vi.fn();
    const onSeekTo = vi.fn();

    updateMediaSession(STATIONS[0], true, { onPlay, onPause, onPrev, onNext, onSeekTo });

    expect(navigator.mediaSession.playbackState).toBe('playing');
    expect(navigator.mediaSession.metadata?.title).toBe(STATIONS[0].name);
    expect(navigator.mediaSession.metadata?.album).toBe('VICE CITY FM // GTA VI Radio');
    expect(setActionHandler).toHaveBeenCalledWith('play', onPlay);
    expect(setActionHandler).toHaveBeenCalledWith('pause', onPause);
    expect(setActionHandler).toHaveBeenCalledWith('previoustrack', onPrev);
    expect(setActionHandler).toHaveBeenCalledWith('nexttrack', onNext);

    updateMediaSession(
      STATIONS[0],
      true,
      { onPlay, onPause, onPrev, onNext, onSeekTo },
      {
        index: 2,
        startTimeSec: 160,
        endTimeSec: 388,
        kind: 'track',
        title: 'Silly Games',
        artist: 'Janet Kay',
        rawLabel: 'Silly Games - Janet Kay',
      },
    );
    expect(navigator.mediaSession.metadata?.title).toBe('Silly Games');
    expect(navigator.mediaSession.metadata?.artist).toContain('Janet Kay');

    updateMediaPositionState(100, 120);
    expect(setPositionState).toHaveBeenCalledWith({
      duration: 100,
      playbackRate: 1,
      position: 100,
    });

    vi.unstubAllGlobals();
  });
});

describe('useRadioEngine', () => {
  type ListenerMap = Record<string, Array<() => void>>;
  interface MockAudioInstance {
    src: string;
    crossOrigin: string | null;
    preload: string;
    volume: number;
    muted: boolean;
    paused: boolean;
    ended: boolean;
    readyState: number;
    currentTime: number;
    duration: number;
    listeners: ListenerMap;
    setAttribute: (k: string, v: string) => void;
    removeAttribute: (k: string) => void;
    addEventListener: (ev: string, cb: () => void) => void;
    removeEventListener: (ev: string, cb: () => void) => void;
    emit: (ev: string) => void;
    load: () => void;
    play: () => Promise<void>;
    pause: () => void;
  }

  let createdAudios: MockAudioInstance[] = [];
  let playBehavior: (audio: MockAudioInstance) => Promise<void>;

  beforeEach(() => {
    window.localStorage.clear();
    createdAudios = [];
    playBehavior = async (audio) => {
      audio.paused = false;
      audio.readyState = 4;
      audio.emit('loadedmetadata');
      audio.emit('canplay');
      audio.emit('playing');
    };

    class MockAudio implements MockAudioInstance {
      src = '';
      crossOrigin: string | null = null;
      preload = '';
      volume = 1;
      muted = false;
      paused = true;
      ended = false;
      readyState = 0;
      currentTime = 0;
      duration = 3600;
      listeners: ListenerMap = {};

      constructor() {
        createdAudios.push(this);
      }
      setAttribute() {}
      removeAttribute(k: string) {
        if (k === 'src') this.src = '';
      }
      addEventListener(ev: string, cb: () => void) {
        this.listeners[ev] = this.listeners[ev] ?? [];
        this.listeners[ev].push(cb);
      }
      removeEventListener(ev: string, cb: () => void) {
        this.listeners[ev] = (this.listeners[ev] ?? []).filter((fn) => fn !== cb);
      }
      emit(ev: string) {
        for (const cb of [...(this.listeners[ev] ?? [])]) {
          cb();
        }
      }
      load() {}
      play() {
        return playBehavior(this);
      }
      pause() {
        this.paused = true;
      }
    }

    vi.stubGlobal('Audio', MockAudio);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('starts locked, powers on, and seeks to live offset on loadedmetadata', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(3_600_123_000); // % 3600 = 123
    const { result } = renderHook(() => useRadioEngine());

    expect(result.current.status).toBe('locked');
    expect(result.current.isPoweredOn).toBe(false);
    expect(result.current.stations).toHaveLength(25);

    await act(async () => {
      await result.current.powerOn();
    });

    expect(result.current.isPoweredOn).toBe(true);
    expect(result.current.status).toBe('playing');
    expect(result.current.activeSourceMode).toBe('static_audio');
    expect(result.current.currentTimeSec).toBe(123);
    expect(createdAudios[0]?.src).toContain('/audio/01-radio-on-u.opus');
  });

  it('falls back to plain <audio> without crossOrigin when external bucket lacks CORS', async () => {
    window.localStorage.setItem(
      'gta_vi_radio_config',
      JSON.stringify({ audioBaseUrl: 'https://bucket.example.com/audio', allowYouTubeFallback: false }),
    );

    playBehavior = async (audio) => {
      if (audio.crossOrigin === 'anonymous') {
        audio.emit('error');
        return;
      }
      audio.paused = false;
      audio.readyState = 4;
      audio.emit('loadedmetadata');
      audio.emit('playing');
    };

    const { result } = renderHook(() => useRadioEngine());

    await act(async () => {
      await result.current.powerOn();
    });

    expect(result.current.status).toBe('playing');
    expect(result.current.corsFallbackActive).toBe(true);
    expect(result.current.analyserNode).toBeNull();
    expect(createdAudios[1]?.crossOrigin).toBeNull();
  });

  it('enters signal_lost without blocking station switching when static files fail', async () => {
    playBehavior = async (audio) => {
      audio.emit('error');
    };

    const { result } = renderHook(() => useRadioEngine());

    await act(async () => {
      await result.current.powerOn();
    });

    expect(result.current.status).toBe('signal_lost');
    expect(result.current.errorDetail).toBeTruthy();
    expect(result.current.attemptedUrl).toContain('01-radio-on-u.m4a');

    // Station switching still works cleanly while in signal_lost
    act(() => {
      result.current.nextStation();
    });

    expect(result.current.currentStation.id).toBe('02');
    expect(result.current.status).toBe('signal_lost');
  });

  it('persists favorites, volume, and handles liveSync / restartFromBeginning', async () => {
    const { result } = renderHook(() => useRadioEngine());

    await act(async () => {
      await result.current.powerOn();
    });

    act(() => {
      result.current.toggleFavorite('14');
      result.current.setVolume(0.42);
      result.current.restartFromBeginning();
    });

    expect(result.current.favorites).toEqual(['14']);
    expect(result.current.volume).toBe(0.42);
    expect(result.current.liveSyncEnabled).toBe(false);
    expect(result.current.currentTimeSec).toBe(0);

    expect(JSON.parse(window.localStorage.getItem('gta_vi_radio_favorites') ?? '[]')).toEqual(['14']);
    expect(JSON.parse(window.localStorage.getItem('gta_vi_radio_volume') ?? '0')).toBe(0.42);
    expect(JSON.parse(window.localStorage.getItem('gta_vi_radio_live_sync') ?? 'true')).toBe(false);

    vi.spyOn(Date, 'now').mockReturnValue(3_600_456_000);
    act(() => {
      result.current.toggleLiveSync();
    });
    expect(result.current.liveSyncEnabled).toBe(true);
    expect(result.current.currentTimeSec).toBe(456);
  });

  it('tracks identified Now Playing songs and supports jumping directly to a station track timestamp', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(0);
    const { result } = renderHook(() => useRadioEngine());

    await act(async () => {
      await result.current.powerOn();
    });

    // At 0s on Radio On-U (intro), nowPlayingTrack stays null while activeTimelineEntry is intro
    expect(result.current.activeTimelineEntry?.kind).toBe('intro');
    expect(result.current.nowPlayingTrack).toBeNull();

    // Seeking to an identified track reveals nowPlayingTrack and disables live sync
    act(() => {
      result.current.seekTo(160);
    });
    expect(result.current.liveSyncEnabled).toBe(false);
    expect(result.current.nowPlayingTrack?.title).toBe('Silly Games');
    expect(result.current.nowPlayingTrack?.artist).toBe('Janet Kay');

    // Selecting another station at a specific track offset tunes directly to that timestamp
    act(() => {
      result.current.selectStation('08', { startTimeSec: 624 });
    });
    expect(result.current.currentStation.id).toBe('08');
    expect(result.current.liveSyncEnabled).toBe(false);
    expect(result.current.currentTimeSec).toBe(624);
    expect(result.current.nowPlayingTrack?.title).toBe('Master Of Puppets');
    expect(result.current.nowPlayingTrack?.artist).toBe('Metallica');
  });
});
