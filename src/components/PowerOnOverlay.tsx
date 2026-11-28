import { ChevronLeft, ChevronRight, Power, Radio } from 'lucide-react';
import type { RadioStation } from '../types/radio';
import { StationArtwork } from './StationArtwork';

interface PowerOnOverlayProps {
  stationCount: number;
  initialStation: RadioStation;
  onPrevPreset: () => void;
  onNextPreset: () => void;
  onPowerOn: () => void;
}

/**
 * Clean first-launch screen unlocking browser audio playback on first gesture,
 * with quick preset preview before tuning in.
 */
export function PowerOnOverlay({
  stationCount,
  initialStation,
  onPrevPreset,
  onNextPreset,
  onPowerOn,
}: PowerOnOverlayProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vice-power-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#07050d]/92 p-4 backdrop-blur-xl"
    >
      {/* Subtle station-tinted atmospheric halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute top-1/2 left-1/2 h-[440px] w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-35 blur-3xl transition-colors duration-500"
          style={{
            background: `radial-gradient(circle, ${initialStation.accentColor}66 0%, ${initialStation.secondaryColor}22 55%, transparent 72%)`,
          }}
        />
      </div>

      <div className="vice-card relative w-full max-w-md overflow-hidden rounded-3xl p-7 text-center sm:p-8">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background: `linear-gradient(90deg, ${initialStation.accentColor}, ${initialStation.secondaryColor})`,
          }}
        />

        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/12 bg-white/5">
          <Radio className="h-6 w-6 text-[#00f0ff]" aria-hidden="true" />
        </div>

        <h1
          id="vice-power-title"
          className="text-2xl font-black tracking-tight uppercase sm:text-3xl"
        >
          <span className="vice-brand-text">Vice City FM</span>
        </h1>
        <p className="mt-1.5 text-sm text-white/60">
          {stationCount} GTA VI stations streaming live 24/7
        </p>

        {/* Clean Preset Station Preview */}
        <div className="vice-surface mt-6 flex items-center gap-3 rounded-2xl p-3 text-left">
          <button
            type="button"
            onClick={onPrevPreset}
            aria-label="Previous preset station"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-white/55 transition hover:bg-white/10 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div
            className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border"
            style={{ borderColor: `${initialStation.accentColor}66` }}
          >
            <StationArtwork station={initialStation} className="h-full w-full" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className="font-mono text-xs font-bold"
                style={{ color: initialStation.accentColor }}
              >
                {initialStation.frequency}
              </span>
              <span className="text-[11px] text-white/40">
                #{String(initialStation.stationNumber).padStart(2, '0')}
              </span>
            </div>
            <p className="truncate text-sm font-bold text-white">
              {initialStation.name}
            </p>
            <p className="truncate text-xs text-white/55">{initialStation.genre}</p>
          </div>

          <button
            type="button"
            onClick={onNextPreset}
            aria-label="Next preset station"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-white/55 transition hover:bg-white/10 hover:text-white"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={onPowerOn}
          autoFocus
          aria-label="Power on Vice City FM and tune in"
          style={{
            background: `linear-gradient(135deg, ${initialStation.accentColor}, ${initialStation.secondaryColor})`,
            boxShadow: `0 10px 32px -6px ${initialStation.accentColor}77`,
          }}
          className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl px-6 py-3.5 text-sm font-extrabold tracking-[0.14em] text-white uppercase transition duration-150 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f0ff] active:scale-[0.99]"
        >
          <Power className="h-4 w-4" aria-hidden="true" />
          <span>Tune In</span>
        </button>

        <p className="mt-4 text-xs text-white/45">
          Audio-only live broadcast · Tap to enable sound
        </p>
      </div>
    </div>
  );
}
