import { useEffect, useRef } from 'react';
import type { PlaybackStatus } from '../types/radio';

interface VisualizerProps {
  analyserNode: AnalyserNode | null;
  status: PlaybackStatus;
  accentColor: string;
  secondaryColor: string;
  isMuted: boolean;
  corsFallbackActive: boolean;
}

const BAR_COUNT = 44;

/**
 * HiDPI neon spectrum visualizer powered by Web Audio AnalyserNode FFT bytes,
 * with a smooth music-reactive synthwave fallback when CORS Web Audio is unavailable.
 */
export function Visualizer({
  analyserNode,
  status,
  accentColor,
  secondaryColor,
  isMuted,
  corsFallbackActive,
}: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedBarsRef = useRef<Float32Array>(new Float32Array(BAR_COUNT));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId = 0;
    let cssWidth = canvas.clientWidth || 320;
    let cssHeight = canvas.clientHeight || 88;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssWidth = canvas.clientWidth || 320;
      cssHeight = canvas.clientHeight || 88;
      canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
      canvas.height = Math.max(1, Math.floor(cssHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(canvas);

    const frequencyData = analyserNode
      ? new Uint8Array(analyserNode.frequencyBinCount)
      : null;

    const isActivelyPlaying = status === 'playing' && !isMuted;
    const isTuning = status === 'tuning' || status === 'loading';
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const drawFrame = (timestamp: number) => {
      const timeSec = timestamp * 0.001;
      const smoothed = smoothedBarsRef.current;

      ctx.clearRect(0, 0, cssWidth, cssHeight);

      let hasLiveFftEnergy = false;
      if (analyserNode && frequencyData && isActivelyPlaying && !corsFallbackActive) {
        analyserNode.getByteFrequencyData(frequencyData);
        for (let i = 0; i < frequencyData.length; i++) {
          if (frequencyData[i] > 2) {
            hasLiveFftEnergy = true;
            break;
          }
        }
      }

      const gap = 3;
      const barWidth = Math.max(2, (cssWidth - gap * (BAR_COUNT - 1)) / BAR_COUNT);
      const baselineY = cssHeight - 10;
      const maxBarHeight = Math.max(16, cssHeight - 20);

      // Subtle horizon baseline glow
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, baselineY + 3);
      ctx.lineTo(cssWidth, baselineY + 3);
      ctx.stroke();
      ctx.restore();

      const gradient = ctx.createLinearGradient(0, baselineY, 0, 6);
      gradient.addColorStop(0, secondaryColor);
      gradient.addColorStop(0.55, accentColor);
      gradient.addColorStop(1, '#ffffff');

      for (let i = 0; i < BAR_COUNT; i++) {
        let targetNorm = 0.06;

        if (hasLiveFftEnergy && frequencyData) {
          // Logarithmic-weighted bin sampling for musical bass-to-treble balance
          const binRatio = Math.pow(i / BAR_COUNT, 1.35);
          const binIndex = Math.min(
            frequencyData.length - 1,
            Math.floor(binRatio * frequencyData.length * 0.72),
          );
          targetNorm = Math.max(0.08, frequencyData[binIndex] / 255);
        } else if (isActivelyPlaying) {
          // Realistic synthwave harmonic fallback when CORS or YouTube preview is active
          const beat = 0.5 + 0.5 * Math.sin(timeSec * 4.4);
          const waveA = Math.sin(timeSec * 3.8 + i * 0.34);
          const waveB = Math.cos(timeSec * 6.3 - i * 0.21);
          const bassEnvelope = Math.exp(-Math.pow((i - 6) / 14, 2)) * (0.35 + 0.35 * beat);
          const trebleSparkle = Math.max(0, waveA * waveB) * 0.42;
          targetNorm = Math.min(0.95, 0.14 + bassEnvelope + trebleSparkle);
        } else if (isTuning) {
          // Sweeping scanner pulse while tuning stations
          const sweepCenter = ((timeSec * 1.4) % 1) * BAR_COUNT;
          const dist = Math.abs(i - sweepCenter);
          targetNorm = Math.max(0.08, 0.65 * Math.exp(-(dist * dist) / 16));
        } else {
          // Calm idle breathing floor
          const idleWave = 0.5 + 0.5 * Math.sin(timeSec * 1.4 + i * 0.25);
          targetNorm = 0.05 + idleWave * 0.05;
        }

        const lerpFactor = hasLiveFftEnergy ? 0.34 : 0.2;
        smoothed[i] = smoothed[i] + (targetNorm - smoothed[i]) * lerpFactor;

        const barHeight = Math.max(3, smoothed[i] * maxBarHeight);
        const x = i * (barWidth + gap);
        const y = baselineY - barHeight;

        ctx.fillStyle = gradient;
        ctx.shadowColor = i % 2 === 0 ? accentColor : secondaryColor;
        ctx.shadowBlur = isActivelyPlaying ? 10 : 4;

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, Math.min(3, barWidth / 2));
        ctx.fill();

        // Crisp peak cap
        if (isActivelyPlaying && barHeight > 10) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.shadowBlur = 0;
          ctx.fillRect(x, Math.max(2, y - 3), barWidth, 1.5);
        }
      }

      if (!prefersReducedMotion) {
        animationFrameId = window.requestAnimationFrame(drawFrame);
      }
    };

    animationFrameId = window.requestAnimationFrame(drawFrame);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
    };
  }, [analyserNode, status, accentColor, secondaryColor, isMuted, corsFallbackActive]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#07040f]/80 px-3 pt-2.5 pb-1.5">
      <div className="mb-1 flex items-center justify-between text-[10px] font-semibold tracking-[0.2em] text-white/45 uppercase">
        <span>Spectrum // {status === 'playing' ? 'Active Feed' : 'Standby'}</span>
        <span>{analyserNode && !corsFallbackActive ? 'Web Audio FFT' : 'Synth Wave'}</span>
      </div>
      <canvas
        ref={canvasRef}
        aria-label="Live radio frequency visualizer"
        className="block h-20 w-full sm:h-24"
      />
    </div>
  );
}
