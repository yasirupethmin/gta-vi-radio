/**
 * Shared Web Audio API context & synthesized FM tuning static SFX.
 */

let sharedAudioContext: AudioContext | null = null;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

/**
 * Returns the shared AudioContext if already created, or attempts to create one.
 * Returns null in environments without Web Audio API support (e.g. SSR/jsdom).
 */
export function getSharedAudioContext(): AudioContext | null {
  if (sharedAudioContext && sharedAudioContext.state !== 'closed') {
    return sharedAudioContext;
  }

  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;

  try {
    sharedAudioContext = new Ctor();
    return sharedAudioContext;
  } catch {
    return null;
  }
}

/**
 * Creates/resumes the shared AudioContext inside a user gesture
 * to satisfy mobile (iOS Safari / Android Chrome) autoplay policies.
 */
export function unlockAudioContext(): AudioContext | null {
  const ctx = getSharedAudioContext();
  if (!ctx) return null;

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Ignore resume errors when called outside an active user gesture
      });
    }

    // Play a 1-sample silent buffer to unlock iOS Web Audio hardware output
    const buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Graceful no-op if Web Audio fails
  }

  return ctx;
}

/**
 * Synthesizes a crisp 150ms FM radio tuning static burst using white noise,
 * a ~1800 Hz bandpass filter (Q 0.8), and a subtle squelch envelope.
 */
export function playTuningStatic(volume = 0.45): void {
  const ctx = getSharedAudioContext();
  if (!ctx) return;

  const clampedVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.45));
  if (clampedVolume <= 0) return;

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const durationSec = 0.15;
    const sampleRate = ctx.sampleRate || 44100;
    const frameCount = Math.max(1, Math.floor(sampleRate * durationSec));

    const noiseBuffer = ctx.createBuffer(1, frameCount, sampleRate);
    const channelData = noiseBuffer.getChannelData(0);

    for (let i = 0; i < frameCount; i += 1) {
      // White noise with a subtle mid-burst crackle modulation for FM authenticity
      const crackle = i > frameCount * 0.2 && i < frameCount * 0.35 ? 1.15 : 0.9;
      channelData[i] = (Math.random() * 2 - 1) * crackle;
    }

    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(1800, ctx.currentTime);
    bandpass.Q.setValueAtTime(0.8, ctx.currentTime);

    const gainNode = ctx.createGain();
    const now = ctx.currentTime;
    const peakGain = clampedVolume * 0.24;

    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.linearRampToValueAtTime(peakGain, now + 0.015);
    gainNode.gain.setValueAtTime(peakGain * 0.85, now + 0.075);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    source.connect(bandpass);
    bandpass.connect(gainNode);
    gainNode.connect(ctx.destination);

    source.onended = () => {
      try {
        source.disconnect();
        bandpass.disconnect();
        gainNode.disconnect();
      } catch {
        // Ignore cleanup errors
      }
    };

    source.start(now);
    source.stop(now + durationSec);
  } catch {
    // Fail gracefully if AudioContext nodes cannot be scheduled
  }
}
