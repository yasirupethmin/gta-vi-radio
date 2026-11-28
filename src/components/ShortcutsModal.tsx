import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: 'Space', description: 'Play or pause playback' },
  { keys: '← / →', description: 'Previous or next station' },
  { keys: '↑ / ↓', description: 'Adjust volume (+ / - 5%)' },
  { keys: 'R', description: 'Tune to a random station' },
  { keys: 'F', description: 'Star or unstar current station' },
  { keys: 'L', description: 'Toggle Live 24/7 broadcast sync' },
  { keys: 'T', description: 'Toggle station tracklist' },
  { keys: 'M', description: 'Mute or unmute audio' },
  { keys: '/', description: 'Focus station search' },
  { keys: '?', description: 'Open keyboard shortcuts' },
] as const;

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0"
      />

      <div className="vice-card relative z-10 w-full max-w-md rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-5 w-5 text-[#00f0ff]" aria-hidden="true" />
            <h2
              id="shortcuts-modal-title"
              className="text-base font-bold text-white"
            >
              Keyboard Shortcuts
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/65 transition hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 divide-y divide-white/8">
          {SHORTCUTS.map((item) => (
            <div
              key={item.keys}
              className="flex items-center justify-between gap-4 py-2.5 text-xs"
            >
              <span className="text-white/75">{item.description}</span>
              <kbd className="shrink-0 rounded-lg border border-white/15 bg-white/8 px-2 py-1 font-mono text-[11px] font-semibold text-white">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
