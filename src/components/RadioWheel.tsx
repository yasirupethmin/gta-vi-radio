import { useCallback, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import type { PlaybackStatus, RadioStation } from '../types/radio';
import {
  StationArtwork,
  getStationShortTag,
  getStatusMeta,
} from './StationArtwork';

interface RadioWheelProps {
  stations: RadioStation[];
  currentStation: RadioStation;
  status: PlaybackStatus;
  favorites: ReadonlySet<string>;
  favoritesOnly: boolean;
  onSelectStation: (stationId: string) => void;
  onNextStation: () => void;
  onPrevStation: () => void;
}

const CX = 250;
const CY = 250;
const OUTER_R = 238;
const INNER_R = 132;
const NODE_RADIUS_PCT = 37.2; // Positioned cleanly inside the wedge ring

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeAnnularSector(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
): string {
  const p1 = polarToCartesian(cx, cy, outerR, startDeg);
  const p2 = polarToCartesian(cx, cy, outerR, endDeg);
  const p3 = polarToCartesian(cx, cy, innerR, endDeg);
  const p4 = polarToCartesian(cx, cy, innerR, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number,
): string {
  const start = polarToCartesian(cx, cy, radius, startDeg);
  const end = polarToCartesian(cx, cy, radius, endDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/**
 * Interactive GTA VI-style 360-degree circular Radio Wheel for desktop tuning.
 * Supports click, hover preview, mouse-wheel scrubbing, and pointer drag tuning.
 */
export function RadioWheel({
  stations,
  currentStation,
  status,
  favorites,
  favoritesOnly,
  onSelectStation,
  onNextStation,
  onPrevStation,
}: RadioWheelProps) {
  const [hoveredStation, setHoveredStation] = useState<RadioStation | null>(null);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const lastWheelStepRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);

  const count = Math.max(1, stations.length);
  const stepDeg = 360 / count;
  const activeStation = hoveredStation ?? currentStation;
  const statusMeta = getStatusMeta(status);

  const handleWheel = useCallback(
    (event: React.WheelEvent<HTMLDivElement>) => {
      event.preventDefault();
      const now = Date.now();
      if (now - lastWheelStepRef.current < 85) return;
      lastWheelStepRef.current = now;

      if (event.deltaY > 0 || event.deltaX > 0) {
        onNextStation();
      } else {
        onPrevStation();
      }
    },
    [onNextStation, onPrevStation],
  );

  const tuneByPointerPosition = useCallback(
    (clientX: number, clientY: number) => {
      const el = wheelRef.current;
      if (!el || stations.length === 0) return;
      const rect = el.getBoundingClientRect();
      const dx = clientX - (rect.left + rect.width / 2);
      const dy = clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy);

      // Ignore clicks inside the center artwork hub
      if (dist < rect.width * 0.23) return;

      let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      if (deg < 0) deg += 360;
      const idx = Math.floor((deg + stepDeg / 2) / stepDeg) % stations.length;
      const target = stations[idx];
      if (target && target.id !== currentStation.id) {
        onSelectStation(target.id);
      }
    },
    [stations, stepDeg, currentStation.id, onSelectStation],
  );

  return (
    <section
      aria-label="Vice City Circular Radio Wheel"
      className="hidden lg:flex flex-col items-center justify-center"
    >
      {/* Top hover/tuned frequency readout strip */}
      <div className="mb-3 flex h-8 items-center gap-2.5 rounded-full border border-white/10 bg-[#0d081a]/80 px-4 text-xs backdrop-blur-md">
        <span
          className="h-2 w-2 rounded-full"
          style={{
            backgroundColor: activeStation.accentColor,
            boxShadow: `0 0 10px ${activeStation.accentColor}`,
          }}
        />
        <span className="font-mono font-bold tracking-wider text-white/90">
          {activeStation.frequency}
        </span>
        <span className="text-white/30">•</span>
        <span className="max-w-[210px] truncate font-semibold text-white">
          {activeStation.name}
        </span>
        <span className="hidden xl:inline text-white/30">•</span>
        <span className="hidden xl:inline max-w-[160px] truncate text-white/60">
          {hoveredStation ? `Preview: ${hoveredStation.genre}` : activeStation.genre}
        </span>
      </div>

      {/* Main 360° Dial */}
      <div
        ref={wheelRef}
        onWheel={handleWheel}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          isDraggingRef.current = true;
        }}
        onPointerMove={(e) => {
          if (!isDraggingRef.current) return;
          tuneByPointerPosition(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          isDraggingRef.current = false;
        }}
        onPointerLeave={() => {
          isDraggingRef.current = false;
          setHoveredStation(null);
        }}
        role="listbox"
        aria-label="Radio stations radial dial"
        className="relative flex h-[470px] w-[470px] select-none items-center justify-center xl:h-[520px] xl:w-[520px]"
      >
        {/* Ambient halo behind wheel */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-6 rounded-full opacity-45 blur-3xl transition-colors duration-500"
          style={{
            background: `radial-gradient(circle, ${currentStation.accentColor}44 0%, ${currentStation.secondaryColor}22 50%, transparent 72%)`,
          }}
        />

        {/* SVG Radial Segments & Glow Arcs */}
        <svg
          viewBox="0 0 500 500"
          className="h-full w-full overflow-visible drop-shadow-[0_18px_40px_rgba(0,0,0,0.75)]"
          aria-hidden="true"
        >
          {/* Outer subtle degree ring */}
          <circle
            cx={CX}
            cy={CY}
            r={OUTER_R + 7}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1"
            strokeDasharray="3 5"
          />

          {stations.map((station, index) => {
            const centerDeg = index * stepDeg - 90;
            const gapDeg = 0.9;
            const startDeg = centerDeg - stepDeg / 2 + gapDeg / 2;
            const endDeg = centerDeg + stepDeg / 2 - gapDeg / 2;
            const isActive = station.id === currentStation.id;
            const isHovered = hoveredStation?.id === station.id;
            const isDimmed = favoritesOnly && !favorites.has(station.id) && !isActive;

            const fillColor = isActive
              ? `${station.accentColor}42`
              : isHovered
                ? `${station.accentColor}26`
                : 'rgba(18, 12, 34, 0.78)';

            const strokeColor = isActive
              ? station.accentColor
              : isHovered
                ? `${station.accentColor}aa`
                : 'rgba(255, 255, 255, 0.08)';

            return (
              <g
                key={station.id}
                style={{ opacity: isDimmed ? 0.35 : 1, transition: 'opacity 200ms ease' }}
              >
                <path
                  d={describeAnnularSector(CX, CY, INNER_R, OUTER_R, startDeg, endDeg)}
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth={isActive ? 2 : 1}
                  className="cursor-pointer transition-all duration-150"
                  onMouseEnter={() => setHoveredStation(station)}
                  onClick={() => onSelectStation(station.id)}
                />
                {isActive && (
                  <path
                    d={describeArc(CX, CY, OUTER_R + 4, startDeg, endDeg)}
                    fill="none"
                    stroke={station.accentColor}
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    style={{
                      filter: `drop-shadow(0 0 8px ${station.accentColor})`,
                    }}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Interactive Station Nodes around the wheel */}
        {stations.map((station, index) => {
          const angleRad = ((index * stepDeg - 90) * Math.PI) / 180;
          const leftPct = 50 + NODE_RADIUS_PCT * Math.cos(angleRad);
          const topPct = 50 + NODE_RADIUS_PCT * Math.sin(angleRad);
          const isActive = station.id === currentStation.id;
          const isHovered = hoveredStation?.id === station.id;
          const isFav = favorites.has(station.id);
          const isDimmed = favoritesOnly && !isFav && !isActive;

          return (
            <button
              key={station.id}
              type="button"
              role="option"
              aria-selected={isActive}
              aria-label={`Station ${station.stationNumber}: ${station.name}, ${station.frequency}`}
              title={`${station.stationNumber}. ${station.name} (${station.frequency})`}
              onMouseEnter={() => setHoveredStation(station)}
              onFocus={() => setHoveredStation(station)}
              onBlur={() => setHoveredStation(null)}
              onClick={() => onSelectStation(station.id)}
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                opacity: isDimmed ? 0.35 : 1,
                borderColor: isActive
                  ? station.accentColor
                  : isHovered
                    ? `${station.accentColor}99`
                    : 'transparent',
                boxShadow: isActive ? `0 0 16px ${station.accentColor}66` : undefined,
              }}
              className={`absolute flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center rounded-full border transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-[#00f0ff] xl:h-11 xl:w-11 ${
                isActive
                  ? 'z-20 scale-115 bg-[#120b24]/95 text-white'
                  : 'z-10 bg-transparent text-white/80 hover:scale-110 hover:text-white'
              }`}
            >
              <span
                className="font-mono text-[9px] leading-none font-bold"
                style={{ color: isActive ? station.accentColor : 'rgba(255,255,255,0.58)' }}
              >
                {String(station.stationNumber).padStart(2, '0')}
              </span>
              <span className="mt-0.5 max-w-[38px] truncate text-[8px] font-extrabold tracking-tight uppercase">
                {getStationShortTag(station)}
              </span>

              {isFav && (
                <Star
                  className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 fill-[#ffb84d] text-[#ffb84d] drop-shadow-[0_0_4px_rgba(255,184,77,0.85)]"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}

        {/* Glowing Center "NOW TUNED" Hub */}
        <div
          className="vice-glass absolute z-30 flex h-[222px] w-[222px] flex-col items-center justify-center overflow-hidden rounded-full border-2 p-4 text-center xl:h-[246px] xl:w-[246px]"
          style={{
            borderColor: `${currentStation.accentColor}88`,
            boxShadow: `0 0 36px ${currentStation.accentColor}35, inset 0 0 28px rgba(0,0,0,0.7)`,
          }}
        >
          {/* Blurred background artwork aura */}
          <div className="pointer-events-none absolute inset-0 opacity-30">
            <StationArtwork
              station={currentStation}
              className="h-full w-full scale-110 blur-sm"
              isSpinning={status === 'playing'}
            />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#090612]/55 via-[#090612]/70 to-[#090612]/90"
          />

          <div className="relative z-10 flex flex-col items-center">
            <div
              className="mb-2 h-16 w-16 overflow-hidden rounded-full border-2 shadow-lg xl:h-20 xl:w-20"
              style={{
                borderColor: currentStation.accentColor,
                boxShadow: `0 0 20px ${currentStation.accentColor}55`,
              }}
            >
              <StationArtwork
                station={currentStation}
                className="h-full w-full"
                iconClassName="h-7 w-7"
                isSpinning={status === 'playing'}
              />
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[9px] font-bold tracking-[0.2em] uppercase ${statusMeta.badgeClasses}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${statusMeta.isLivePulse ? 'animate-pulse' : ''}`}
                style={{ backgroundColor: statusMeta.dotColor }}
              />
              {statusMeta.label}
            </span>

            <p className="mt-1.5 max-w-[170px] truncate text-sm font-black tracking-tight text-white xl:text-base">
              {currentStation.name}
            </p>
            <p
              className="font-mono text-[11px] font-bold tracking-widest"
              style={{ color: currentStation.secondaryColor }}
            >
              {currentStation.frequency}
            </p>
          </div>
        </div>
      </div>

      <p className="mt-2 text-[11px] tracking-wider text-white/45 uppercase">
        Scroll wheel or drag dial to tune · {stations.length} stations
      </p>
    </section>
  );
}
