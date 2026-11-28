import { useEffect, useState } from 'react';
import { Globe, Radio, Tv, X } from 'lucide-react';
import { normalizeAudioBaseUrl } from '../audio/liveSync';
import type { ActiveSourceMode, AudioSourceConfig } from '../types/radio';

interface AudioSourceModalProps {
  isOpen: boolean;
  config: AudioSourceConfig;
  activeSourceMode: ActiveSourceMode;
  corsFallbackActive: boolean;
  onClose: () => void;
  onSaveConfig: (next: Partial<AudioSourceConfig>) => void;
}

const DEFAULT_ENV_URL = normalizeAudioBaseUrl(
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_AUDIO_BASE_URL as string | undefined)
    : undefined,
);

function getConnectionStatusText(
  mode: ActiveSourceMode,
  corsFallbackActive: boolean,
): { label: string; colorClass: string } {
  if (mode === 'static_audio') {
    return corsFallbackActive
      ? { label: 'Connected · Direct audio stream', colorClass: 'text-[#ffb84d]' }
      : { label: 'Connected · Full spectrum audio', colorClass: 'text-[#05ffa1]' };
  }
  if (mode === 'youtube_fallback') {
    return { label: 'Connected · YouTube preview audio', colorClass: 'text-[#ff7ebc]' };
  }
  return { label: 'Disconnected · No active stream', colorClass: 'text-white/55' };
}

/**
 * Clean listener-focused Audio Settings modal for fallback mode and custom stream CDN URL.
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

  const statusInfo = getConnectionStatusText(activeSourceMode, corsFallbackActive);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedUrl = draftUrl.trim().replace(/\/+$/, '');
    onSaveConfig({
      audioBaseUrl: normalizedUrl || DEFAULT_ENV_URL,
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
        className="vice-card relative z-10 w-full max-w-lg overflow-hidden rounded-3xl p-6 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="audio-source-modal-title"
              className="text-lg font-bold tracking-tight text-white"
            >
              Audio Settings
            </h2>
            <p className="mt-0.5 text-xs text-white/55">
              Configure fallback playback or point to a custom audio mirror.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/65 transition hover:text-white focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Status Pill */}
        <div className="vice-surface mt-5 flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs">
          <Radio className="h-4 w-4 shrink-0 text-white/60" aria-hidden="true" />
          <span className={`font-medium ${statusInfo.colorClass}`}>
            {statusInfo.label}
          </span>
        </div>

        {/* YouTube Preview Fallback Toggle */}
        <div className="vice-surface mt-4 flex items-center justify-between gap-4 rounded-2xl p-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Tv className="h-4 w-4 text-[#ff2e93]" aria-hidden="true" />
              <span className="text-sm font-semibold text-white">
                YouTube Audio Fallback
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-white/55">
              Automatically stream audio via hidden YouTube player if the primary station server is unreachable.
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
                ? 'border-[#ff2e93] bg-[#ff2e93]/45'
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

        {/* Base URL Input */}
        <div className="mt-4">
          <label
            htmlFor="audio-base-url-input"
            className="flex items-center gap-2 text-xs font-semibold text-white/80"
          >
            <Globe className="h-3.5 w-3.5 text-[#00f0ff]" aria-hidden="true" />
            Stream Server Base URL
          </label>
          <input
            id="audio-base-url-input"
            type="text"
            value={draftUrl}
            onChange={(e) => setDraftUrl(e.target.value)}
            placeholder={DEFAULT_ENV_URL}
            className="mt-2 w-full rounded-xl border border-white/12 bg-black/45 px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-white/35 focus:border-[#00f0ff] focus:outline-none"
          />

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDraftUrl(DEFAULT_ENV_URL)}
              className="cursor-pointer rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/75 transition hover:border-white/25 hover:text-white"
            >
              Reset Default
            </button>
            <button
              type="button"
              onClick={() => setDraftUrl('/audio')}
              className="cursor-pointer rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/75 transition hover:border-white/25 hover:text-white"
            >
              Local (/audio)
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/10 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="cursor-pointer rounded-xl bg-gradient-to-r from-[#ff2e93] to-[#ffb84d] px-5 py-2 text-xs font-bold text-white shadow-lg transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
          >
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
