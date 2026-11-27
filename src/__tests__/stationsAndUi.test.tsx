import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import {
  buildStationAudioUrls,
  computeLiveOffsetSeconds,
  formatTime,
  normalizeAudioBaseUrl,
} from '../audio/liveSync';
import { STATIONS, getStationById } from '../data/stations';

describe('STATIONS data integrity', () => {
  it('contains exactly 25 stations with unique IDs, numbers, slugs, YouTube IDs, and frequencies', () => {
    expect(STATIONS).toHaveLength(25);

    const ids = new Set<string>();
    const numbers = new Set<number>();
    const slugs = new Set<string>();
    const youtubeIds = new Set<string>();
    const frequencies = new Set<string>();

    for (const station of STATIONS) {
      expect(station.id.trim().length).toBeGreaterThan(0);
      expect(station.name.trim().length).toBeGreaterThan(0);
      expect(station.genre.trim().length).toBeGreaterThan(0);
      expect(station.tagline.trim().length).toBeGreaterThan(0);
      expect(station.estimatedDurationSec).toBeGreaterThan(0);

      ids.add(station.id);
      numbers.add(station.stationNumber);
      slugs.add(station.slug);
      youtubeIds.add(station.youtubeId);
      frequencies.add(station.frequency);

      expect(station.stationNumber).toBeGreaterThanOrEqual(1);
      expect(station.stationNumber).toBeLessThanOrEqual(25);
      expect(station.frequency).toMatch(/^\d+\.\d+\sFM$/);
      expect(station.youtubeUrl).toContain(station.youtubeId);
      expect(station.thumbnailUrl).toBe(
        `https://i.ytimg.com/vi/${station.youtubeId}/hqdefault.jpg`,
      );
      expect(station.audioSources.opusFile).toMatch(/\.opus$/);
      expect(station.audioSources.m4aFile).toMatch(/\.m4a$/);
      expect(station.audioSources.opusFile.startsWith(station.slug)).toBe(true);
      expect(station.audioSources.m4aFile.startsWith(station.slug)).toBe(true);
    }

    expect(ids.size).toBe(25);
    expect(numbers.size).toBe(25);
    expect(slugs.size).toBe(25);
    expect(youtubeIds.size).toBe(25);
    expect(frequencies.size).toBe(25);

    for (let i = 1; i <= 25; i++) {
      expect(numbers.has(i)).toBe(true);
    }
  });

  it('resolves every valid station via getStationById and returns undefined for invalid IDs', () => {
    for (const station of STATIONS) {
      expect(getStationById(station.id)).toEqual(station);
    }

    expect(getStationById('')).toBeUndefined();
    expect(getStationById('00')).toBeUndefined();
    expect(getStationById('26')).toBeUndefined();
    expect(getStationById('vice-city-unknown')).toBeUndefined();
  });
});

describe('live sync & audio URL helpers', () => {
  it('calculates deterministic 24/7 offsets and formats timestamps', () => {
    expect(computeLiveOffsetSeconds(3600, 7_200_042_000)).toBe(42);
    expect(computeLiveOffsetSeconds(1800, 1_800_900_000)).toBe(900);
    expect(formatTime(42)).toBe('00:42');
    expect(formatTime(3665)).toBe('01:01:05');
  });

  it('normalizes external audio base URLs and constructs opus/m4a fallback URLs', () => {
    expect(normalizeAudioBaseUrl(undefined)).toBe('/audio');
    expect(normalizeAudioBaseUrl('  https://pub-demo.r2.dev/stations///  ')).toBe(
      'https://pub-demo.r2.dev/stations',
    );

    const urls = buildStationAudioUrls('https://pub-demo.r2.dev/stations/', STATIONS[13]);
    expect(urls).toEqual({
      opusUrl: `https://pub-demo.r2.dev/stations/${STATIONS[13].audioSources.opusFile}`,
      m4aUrl: `https://pub-demo.r2.dev/stations/${STATIONS[13].audioSources.m4aFile}`,
    });
  });
});

describe('<App /> UI smoke & Power On transition', () => {
  let originalScrollIntoView: typeof Element.prototype.scrollIntoView | undefined;
  let originalGetContext: typeof HTMLCanvasElement.prototype.getContext;

  beforeEach(() => {
    window.localStorage.clear();

    originalScrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = vi.fn();

    originalGetContext = HTMLCanvasElement.prototype.getContext;
    const mockCanvasCtx = {
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      roundRect: vi.fn(),
      fill: vi.fn(),
      fillRect: vi.fn(),
      strokeStyle: '',
      fillStyle: '',
      lineWidth: 1,
      shadowColor: '',
      shadowBlur: 0,
    };
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => mockCanvasCtx as unknown as CanvasRenderingContext2D,
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    vi.stubGlobal(
      'ResizeObserver',
      class MockResizeObserver {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );

    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );

    class MockAudio {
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
      private listeners: Record<string, Array<() => void>> = {};

      setAttribute() {}
      removeAttribute(name: string) {
        if (name === 'src') this.src = '';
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
      async play() {
        this.paused = false;
        this.readyState = 4;
        this.emit('loadedmetadata');
        this.emit('canplay');
        this.emit('playing');
      }
      pause() {
        this.paused = true;
      }
    }

    vi.stubGlobal('Audio', MockAudio);
  });

  afterEach(() => {
    cleanup();
    Element.prototype.scrollIntoView = originalScrollIntoView as typeof Element.prototype.scrollIntoView;
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders the Power On overlay and unlocks the 25-station radio deck when clicked', async () => {
    const { container } = render(<App />);

    // Power On overlay should be visible initially
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeTruthy();
    expect(screen.getByText(/25 CHANNELS READY/i)).toBeTruthy();

    const powerOnBtn = screen.getByRole('button', {
      name: /power on vice city fm and tune in/i,
    });
    fireEvent.click(powerOnBtn);

    // Overlay disappears after ignition
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    // Radio interface is active with STATIC AUDIO badge and all 25 stations accessible
    expect(screen.getByText('STATIC AUDIO')).toBeTruthy();
    const radioWheel = screen.getByLabelText('Vice City Circular Radio Wheel');
    const wheelOptions = within(radioWheel).getAllByRole('option');
    expect(wheelOptions).toHaveLength(25);
    for (const station of STATIONS) {
      const matches = container.querySelectorAll(`[data-station-id="${station.id}"]`);
      expect(matches.length).toBeGreaterThanOrEqual(1);
    }

    // Tune to station 21 via the radio wheel and verify the HUD updates
    const station21 = STATIONS[20];
    const station21Option = within(radioWheel).getByRole('option', {
      name: new RegExp(`Station ${station21.stationNumber}: ${station21.name}`, 'i'),
    });
    fireEvent.click(station21Option);

    await waitFor(() => {
      expect(screen.getAllByText(station21.name).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(station21.frequency).length).toBeGreaterThanOrEqual(1);
    });
  });
});
