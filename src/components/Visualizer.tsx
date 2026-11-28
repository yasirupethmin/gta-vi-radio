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

const BAR_COUNT = 42;

/**
 * Clean HiDPI audio spectrum visualizer powered by Web Audio AnalyserNode FFT,
 * smoothly falling back to music-reactive synth waves when CORS Web Audio is inactive.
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
    let cssHeight = canvas.clientHeight || 68;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssWidth = canvas.clientWidth || 320;
      cssHeight = canvas.clientHeight || 68;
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
      const baselineY = cssHeight - 4;
      const maxBarHeight = Math.max(12, cssHeight - 8);

      const gradient = ctx.createLinearGradient(0, baselineY, 0, 4);
      gradient.addColorStop(0, secondaryColor);
      gradient.addColorStop(0.6, accentColor);
      gradient.addColorStop(1, 'rgba(255, 255, 255, 0.92)');

      for (let i = 0; i < BAR_COUNT; i++) {
        let targetNorm = 0.06;

        if (hasLiveFftEnergy && frequencyData) {
          const binRatio = Math.pow(i / BAR_COUNT, 1.35);
          const binIndex = Math.min(
            frequencyData.length - 1,
            Math.floor(binRatio * frequencyData.length * 0.72),
          );
          targetNorm = Math.max(0.08, frequencyData[binIndex] / 255);
        } else if (isActivelyPlaying) {
          const beat = 0.5 + 0.5 * Math.sin(timeSec * 4.4);
          const waveA = Math.sin(timeSec * 3.8 + i * 0.34);
          const waveB = Math.cos(timeSec * 6.3 - i * 0.21);
          const bassEnvelope = Math.exp(-Math.pow((i - 6) / 14, 2)) * (0.34 + 0.36 * beat);
          const trebleSparkle = Math.max(0, waveA * waveB) * 0.42;
          targetNorm = Math.min(0.94, 0.12 + bassEnvelope + trebleSparkle);
        } else if (isTuning) {
          const sweepCenter = ((timeSec * 1.45) % 1) * BAR_COUNT;
          const dist = Math.abs(i - sweepCenter);
          targetNorm = Math.max(0.08, 0.65 * Math.exp(-(dist * dist) / 14));
        } else {
          const idleWave = 0.5 + 0.5 * Math.sin(timeSec * 1.4 + i * 0.25);
          targetNorm = 0.05 + idleWave * 0.04;
        }

        const lerpFactor = hasLiveFftEnergy ? 0.34 : 0.2;
        smoothed[i] = smoothed[i] + (targetNorm - smoothed[i]) * lerpFactor;

        const barHeight = Math.max(3, smoothed[i] * maxBarHeight);
        const x = i * (barWidth + gap);
        const y = baselineY - barHeight;

        ctx.fillStyle = gradient;
        ctx.shadowColor = i % 2 === 0 ? accentColor : secondaryColor;
        ctx.shadowBlur = isActivelyPlaying ? 8 : 2;

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, Math.min(3, barWidth / 2));
        ctx.fill();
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
    <div className="vice-surface overflow-hidden rounded-2xl px-3.5 py-2.5">
      <canvas
        ref={canvasRef}
        aria-label="Live audio spectrum visualizer"
        className="block h-14 w-full sm:h-16"
      />
    </div>
  );
}
