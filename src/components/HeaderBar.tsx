import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Keyboard,
  Moon,
  Radio,
  SlidersHorizontal,
} from 'lucide-react';
import type { PlaybackStatus } from '../types/radio';
import { formatTime } from './StationArtwork';

interface HeaderBarProps {
  stationCount: number;
  status: PlaybackStatus;
  sleepRemainingSec: number | null;
  canInstallPwa: boolean;
  onSetSleepTimer: (minutes: number | null) => void;
  onInstallPwa: () => void;
  onOpenShortcuts: () => void;
  onOpenSettings: () => void;
}

const SLEEP_PRESETS = [15, 30, 45, 60, 90] as const;

export function HeaderBar({
  stationCount,
  status,
  sleepRemainingSec,
  canInstallPwa,
  onSetSleepTimer,
  onInstallPwa,
  onOpenShortcuts,
  onOpenSettings,
}: HeaderBarProps) {
  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!sleepMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setSleepMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, [sleepMenuOpen]);

  return (
    <header className="mb-5 flex items-center justify-between gap-3">
      {/* Brand Lockup */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/[0.04] shadow-inner">
          <Radio className="h-5 w-5 text-[#ff2e93]" aria-hidden="true" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-black tracking-[0.12em] uppercase sm:text-lg">
              <span className="vice-brand-text">Vice City FM</span>
            </h1>
            {status === 'playing' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#05ffa1]/12 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#05ffa1] uppercase">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#05ffa1]" />
                Live
              </span>
            )}
          </div>
          <p className="text-xs text-white/50">
            GTA VI · {stationCount} Radio Stations
          </p>
        </div>
      </div>

      {/* Clean Right Controls */}
      <div className="flex items-center gap-2">
        {canInstallPwa && (
          <button
            type="button"
            onClick={onInstallPwa}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#00f0ff]/35 bg-[#00f0ff]/10 px-3 py-2 text-xs font-semibold text-[#66f6ff] transition hover:bg-[#00f0ff]/20 focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Install App</span>
          </button>
        )}

        {/* Sleep Timer Popover */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setSleepMenuOpen((prev) => !prev)}
            aria-expanded={sleepMenuOpen}
            aria-label="Sleep timer"
            title="Sleep timer"
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
              sleepRemainingSec !== null
                ? 'border-[#b967ff]/50 bg-[#b967ff]/15 text-[#d8b4fe]'
                : 'border-white/10 bg-white/[0.04] text-white/75 hover:border-white/20 hover:text-white'
            }`}
          >
            <Moon className="h-4 w-4" aria-hidden="true" />
            {sleepRemainingSec !== null ? (
              <span className="font-mono tabular-nums">
                {formatTime(sleepRemainingSec)}
              </span>
            ) : (
              <span className="hidden md:inline">Sleep</span>
            )}
          </button>

          {sleepMenuOpen && (
            <div
              role="menu"
              aria-label="Sleep timer presets"
              className="vice-card absolute right-0 z-40 mt-2 w-44 rounded-2xl p-1.5 shadow-2xl"
            >
              <p className="px-2.5 py-1.5 text-[11px] font-semibold tracking-wider text-white/45 uppercase">
                Sleep Timer
              </p>
              {SLEEP_PRESETS.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSetSleepTimer(minutes);
                    setSleepMenuOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium text-white/85 transition hover:bg-white/10 hover:text-white"
                >
                  <span>{minutes} minutes</span>
                </button>
              ))}
              {sleepRemainingSec !== null && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSetSleepTimer(null);
                    setSleepMenuOpen(false);
                  }}
                  className="mt-1 flex w-full cursor-pointer items-center rounded-xl border-t border-white/10 px-2.5 py-2 text-left text-xs font-semibold text-[#ff6b8f] transition hover:bg-[#ff3e6c]/12"
                >
                  Turn off timer
                </button>
              )}
            </div>
          )}
        </div>

        {/* Keyboard Shortcuts Trigger */}
        <button
          type="button"
          onClick={onOpenShortcuts}
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts (?)"
          className="hidden sm:inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/70 transition hover:border-white/20 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
        >
          <Keyboard className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Clean Stream Settings Trigger */}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Audio settings"
          title="Audio source settings"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-white/75 transition hover:border-white/20 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Settings</span>
        </button>
      </div>
    </header>
  );
}
