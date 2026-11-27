import { Power, Radio, Sparkles, Waves } from 'lucide-react';

interface PowerOnOverlayProps {
  stationCount: number;
  initialStationName: string;
  initialFrequency: string;
  onPowerOn: () => void;
}

/**
 * Full-screen Vice City dashboard ignition overlay that unlocks Web Audio / HTMLAudio
 * playback on the listener's first intentional gesture.
 */
export function PowerOnOverlay({
  stationCount,
  initialStationName,
  initialFrequency,
  onPowerOn,
}: PowerOnOverlayProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vice-power-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090612]/90 p-4 backdrop-blur-xl"
    >
      {/* Sunset horizon glow & perspective floor */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/2 h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-gradient-to-b from-[#ff2e93]/35 via-[#ffb84d]/20 to-transparent blur-3xl" />
        <div className="absolute bottom-0 left-0 right-0 h-56 vice-grid-floor opacity-70" />
      </div>

      <div className="vice-glass relative w-full max-w-lg overflow-hidden rounded-3xl border border-white/15 p-7 text-center sm:p-10">
        {/* Top neon accent bar */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#ff2e93] via-[#ffb84d] to-[#00f0ff]"
        />

        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#ff2e93]/40 bg-gradient-to-br from-[#ff2e93]/25 via-[#b967ff]/15 to-[#00f0ff]/25 shadow-[0_0_32px_rgba(255,46,147,0.35)]">
          <Radio className="h-8 w-8 text-[#00f0ff]" aria-hidden="true" />
        </div>

        <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#00f0ff]/35 bg-[#00f0ff]/10 px-3.5 py-1 text-[11px] font-semibold tracking-[0.22em] text-[#00f0ff] uppercase">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Leonida Broadcast Network
        </p>

        <h1
          id="vice-power-title"
          className="mt-1 text-3xl font-black tracking-tight uppercase sm:text-4xl"
        >
          <span className="vice-text-gradient">Vice City FM</span>
        </h1>

        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/75">
          <span className="font-semibold text-white">{stationCount} GTA VI radio stations</span>{' '}
          loaded and calibrated for{' '}
          <span className="font-semibold text-[#ffb84d]">24/7 static-audio live sync</span>.
          Tap ignition to unlock browser audio and drop into the strip.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-white/65">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 font-mono">
            <Waves className="h-3.5 w-3.5 text-[#ff2e93]" aria-hidden="true" />
            Preset: {initialFrequency} · {initialStationName}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 font-mono">
            25 CHANNELS READY
          </span>
        </div>

        <button
          type="button"
          onClick={onPowerOn}
          autoFocus
          aria-label="Power on Vice City FM and tune in"
          className="group relative mt-8 inline-flex w-full cursor-pointer items-center justify-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-r from-[#ff2e93] via-[#ff4b7d] to-[#ffb84d] px-7 py-4 text-base font-extrabold tracking-[0.16em] text-white uppercase shadow-[0_0_36px_rgba(255,46,147,0.5)] transition duration-200 hover:scale-[1.015] hover:shadow-[0_0_48px_rgba(0,240,255,0.55)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00f0ff] active:scale-[0.99]"
        >
          <Power
            className="h-5 w-5 transition-transform duration-200 group-hover:rotate-12"
            aria-hidden="true"
          />
          <span>Power On // Tune In</span>
        </button>

        <p className="mt-4 text-[11px] tracking-wider text-white/45 uppercase">
          Audio-only streaming · Zero video overhead
        </p>
      </div>
    </div>
  );
}
