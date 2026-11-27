import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Globe,
  ShieldAlert,
  Terminal,
  Tv,
  X,
} from 'lucide-react';
import type { ActiveSourceMode, AudioSourceConfig } from '../types/radio';

interface AudioSourceModalProps {
  isOpen: boolean;
  config: AudioSourceConfig;
  activeSourceMode: ActiveSourceMode;
  corsFallbackActive: boolean;
  onClose: () => void;
  onSaveConfig: (next: Partial<AudioSourceConfig>) => void;
}

const EXTRACT_COMMAND = 'python scripts/extract_audio.py';

const PRESET_URLS = [
  { label: 'Local /audio', value: '/audio' },
  { label: 'Cloudflare R2', value: 'https://pub-xxxx.r2.dev/stations' },
  { label: 'Archive.org', value: 'https://archive.org/download/gta-vi-radio' },
] as const;

/**
 * Glassmorphic runtime configuration modal for static audio hosting (R2 / Archive.org / local),
 * YouTube IFrame preview fallback toggle, CORS status readout, and audio extraction command.
 */
export function AudioSourceModal({
  isOpen,
  config,
  activeSourceMode,
  corsFallbackActive,
  onClose,
  onSaveConfig,
}: AudioSourceModalProps) {
  const [draftUrl, setDraftUrl] = useState(config.audioBaseUrl);
  const [draftYoutubeFallback, setDraftYoutubeFallback] = useState(
    config.allowYouTubeFallback,
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDraftUrl(config.audioBaseUrl);
    setDraftYoutubeFallback(config.allowYouTubeFallback);
  }, [isOpen, config.audioBaseUrl, config.allowYouTubeFallback]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(EXTRACT_COMMAND);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedUrl = draftUrl.trim().replace(/\/+$/, '');
    onSaveConfig({
      audioBaseUrl: normalizedUrl || '/audio',
      allowYouTubeFallback: draftYoutubeFallback,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="audio-source-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0"
      />

      <form
        onSubmit={handleSubmit}
        className="vice-glass relative z-10 w-full max-w-xl overflow-hidden rounded-3xl border border-white/15 p-6 shadow-2xl sm:p-7"
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#00f0ff] via-[#b967ff] to-[#ff2e93]"
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em] text-[#00f0ff] uppercase">
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              Audio Hosting &amp; Fallback
            </p>
            <h2
              id="audio-source-modal-title"
              className="mt-1 text-xl font-black tracking-tight text-white"
            >
              Configure Static Audio Source
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-white/5 text-white/70 transition hover:text-white focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Base URL Input */}
        <div className="mt-5">
          <label
            htmlFor="audio-base-url-input"
            className="flex items-center gap-2 text-xs font-semibold tracking-wider text-white/80 uppercase"
          >
            <Globe className="h-3.5 w-3.5 text-[#ff2e93]" aria-hidden="true" />
            Static Audio Base URL (no trailing slash)
          </label>
          <input
            id="audio-base-url-input"
            type="text"
            value={draftUrl}
            onChange={(e) => setDraftUrl(e.target.value)}
            placeholder="https://pub-xxxx.r2.dev/stations or /audio"
            className="mt-2 w-full rounded-xl border border-white/15 bg-[#080511]/90 px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-white/35 focus:border-[#00f0ff] focus:outline-none"
          />

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-white/50">Quick presets:</span>
            {PRESET_URLS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setDraftUrl(preset.value)}
                className="cursor-pointer rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/75 transition hover:border-[#00f0ff]/50 hover:text-[#00f0ff]"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* YouTube Preview Fallback Toggle */}
        <div className="mt-5 flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Tv className="h-4 w-4 text-[#ff2e93]" aria-hidden="true" />
              <span className="text-sm font-bold text-white">
                YouTube Preview Fallback
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-white/60">
              Automatically fall back to hidden audio-only YouTube IFrame playback when static{' '}
              <code className="font-mono text-white/80">.opus</code> /{' '}
              <code className="font-mono text-white/80">.m4a</code> files are missing.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={draftYoutubeFallback}
            aria-label="Toggle YouTube Preview Fallback"
            onClick={() => setDraftYoutubeFallback((prev) => !prev)}
            className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border transition focus-visible:outline-2 focus-visible:outline-[#00f0ff] ${
              draftYoutubeFallback
                ? 'border-[#ff2e93] bg-[#ff2e93]/40'
                : 'border-white/20 bg-white/10'
            }`}
          >
            <span
              className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                draftYoutubeFallback ? 'translate-x-6' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        {/* CORS & Runtime Engine Status */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/35 px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <ShieldAlert
              className={`h-4 w-4 ${
                corsFallbackActive ? 'text-[#ffb84d]' : 'text-[#05ffa1]'
              }`}
              aria-hidden="true"
            />
            <span className="text-white/75">Web Audio CORS Status:</span>
            <span
              className={`font-mono font-bold ${
                corsFallbackActive ? 'text-[#ffb84d]' : 'text-[#05ffa1]'
              }`}
            >
              {corsFallbackActive ? 'CORS FALLBACK ACTIVE' : 'FULL FFT ENABLED'}
            </span>
          </div>
          <span className="font-mono text-[11px] text-white/55 uppercase">
            Source: {activeSourceMode}
          </span>
        </div>

        {/* One-line Extraction Command */}
        <div className="mt-4 rounded-2xl border border-white/10 bg-[#07040f]/90 p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-white/65 uppercase">
              <Terminal className="h-3.5 w-3.5 text-[#00f0ff]" aria-hidden="true" />
              Extract All 25 Stations (yt-dlp / ffmpeg)
            </span>

            <button
              type="button"
              onClick={handleCopyCommand}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-semibold text-white/85 transition hover:border-[#00f0ff]/60 hover:text-[#00f0ff]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#05ffa1]" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Command
                </>
              )}
            </button>
          </div>
          <code className="block overflow-x-auto rounded-lg bg-black/50 px-3 py-2 font-mono text-xs text-[#00f0ff]">
            {EXTRACT_COMMAND}
          </code>
        </div>

        {/* Footer Actions */}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 transition hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="cursor-pointer rounded-xl bg-gradient-to-r from-[#ff2e93] to-[#00f0ff] px-5 py-2 text-xs font-extrabold tracking-wider text-white uppercase shadow-[0_0_22px_rgba(255,46,147,0.4)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
          >
            Save &amp; Apply
          </button>
        </div>
      </form>
    </div>
  );
}
