import { useMemo, useState } from 'react';
import { parseStationFrequencyMhz } from '../data/stationHelpers';
import type { RadioStation } from '../types/radio';

interface FmTunerScaleProps {
  stations: RadioStation[];
  currentStation: RadioStation;
  onSelectStation: (stationId: string) => void;
}

/**
 * Sleek horizontal FM Band Tuner rail sorted from lowest to highest frequency (87.9–107.7 MHz).
 * Lets listeners visually scan frequencies and jump directly across the FM dial.
 */
export function FmTunerScale({
  stations,
  currentStation,
  onSelectStation,
}: FmTunerScaleProps) {
  const [hoveredStation, setHoveredStation] = useState<RadioStation | null>(null);

  const sortedByFreq = useMemo(() => {
    return [...stations]
      .map((station) => ({
        station,
        mhz: parseStationFrequencyMhz(station.frequency),
      }))
      .sort((a, b) => a.mhz - b.mhz);
  }, [stations]);

  const minMhz = sortedByFreq[0]?.mhz ?? 87.9;
  const maxMhz = sortedByFreq[sortedByFreq.length - 1]?.mhz ?? 107.7;
  const span = Math.max(0.1, maxMhz - minMhz);

  const getLeftPct = (mhz: number) => {
    const raw = ((mhz - minMhz) / span) * 100;
    return Math.min(98, Math.max(2, raw));
  };

  const activeMhz = parseStationFrequencyMhz(currentStation.frequency);
  const needleLeftPct = getLeftPct(activeMhz);
  const displayStation = hoveredStation ?? currentStation;

  return (
    <div className="vice-surface rounded-2xl px-3.5 py-2.5">
      <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
        <span className="font-mono font-semibold text-white/45">
          {minMhz.toFixed(1)} FM
        </span>
        <span className="truncate font-medium text-white/80">
          <span
            className="font-mono font-bold"
            style={{ color: displayStation.accentColor }}
          >
            {displayStation.frequency}
          </span>
          <span className="mx-1.5 text-white/30">·</span>
          <span>{displayStation.name}</span>
        </span>
        <span className="font-mono font-semibold text-white/45">
          {maxMhz.toFixed(1)} FM
        </span>
      </div>

      {/* Tuner Rail */}
      <div
        role="listbox"
        aria-label="FM frequency tuner band"
        className="relative flex h-7 items-center"
        onMouseLeave={() => setHoveredStation(null)}
      >
        {/* Base Track Line */}
        <div
          aria-hidden="true"
          className="absolute inset-x-1 h-0.5 rounded-full bg-white/12"
        />

        {/* Animated Needle Indicator */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0.5 bottom-0.5 w-0.5 -translate-x-1/2 rounded-full transition-[left] duration-300 ease-out"
          style={{
            left: `${needleLeftPct}%`,
            backgroundColor: currentStation.accentColor,
            boxShadow: `0 0 10px ${currentStation.accentColor}`,
          }}
        />

        {/* Clickable Frequency Nodes */}
        {sortedByFreq.map(({ station, mhz }) => {
          const isActive = station.id === currentStation.id;
          const isHovered = hoveredStation?.id === station.id;
          const leftPct = getLeftPct(mhz);

          return (
            <button
              key={station.id}
              type="button"
              role="option"
              aria-selected={isActive}
              aria-label={`Tune to ${station.frequency} ${station.name}`}
              title={`${station.frequency} — ${station.name}`}
              onMouseEnter={() => setHoveredStation(station)}
              onFocus={() => setHoveredStation(station)}
              onBlur={() => setHoveredStation(null)}
              onClick={() => onSelectStation(station.id)}
              style={{ left: `${leftPct}%` }}
              className="group absolute flex h-7 w-4 -translate-x-1/2 cursor-pointer items-center justify-center focus-visible:outline-none"
            >
              <span
                className={`block rounded-full transition-all duration-150 ${
                  isActive
                    ? 'h-3.5 w-1.5'
                    : isHovered
                      ? 'h-3 w-1 bg-white'
                      : 'h-2 w-0.5 bg-white/30 group-hover:h-3 group-hover:bg-white/80'
                }`}
                style={
                  isActive
                    ? {
                        backgroundColor: station.accentColor,
                        boxShadow: `0 0 8px ${station.accentColor}`,
                      }
                    : undefined
                }
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
