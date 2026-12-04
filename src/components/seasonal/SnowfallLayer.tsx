import React, { useEffect, useRef } from 'react';
import { useAppReducedMotion } from '../../lib/motion';
import type { SnowfallIntensity } from '../../types';
import {
  hasViewportSizeChanged,
  measureWindowFullViewport,
  type FullViewportSize,
} from '../../utils/viewportMetrics';

export interface SnowfallLayerProps {
  intensity: SnowfallIntensity;
  isDark?: boolean;
}

type ParticleKind = 'distant' | 'mid' | 'foreground' | 'crystal';

interface SnowflakeParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  alpha: number;
  kind: ParticleKind;
  rot: number;
  vRot: number;
}

// Bound high-DPI desktop surfaces while retaining native mobile detail.
const MAX_CANVAS_PIXELS = 4_194_304;

const TARGET_COUNTS: Record<Exclude<SnowfallIntensity, 'off'>, { mobile: number; desktop: number }> = {
  light: { mobile: 44, desktop: 68 },
  medium: { mobile: 92, desktop: 132 },
  strong: { mobile: 148, desktop: 196 },
};

/** Pre-renders a crisp 6-point crystalline snowflake sprite onto an offscreen canvas. */
function buildCrystalSprite(isDark: boolean): HTMLCanvasElement {
  const size = 28;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size / 2;
  const cy = size / 2;
  const arm = 10.5;
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';

  // Light mode uses cool ice-blue outline so crystal flakes remain crisp on pale lavender-white
  ctx.strokeStyle = isDark ? 'rgba(242, 248, 255, 0.96)' : 'rgba(116, 144, 186, 0.88)';
  ctx.lineWidth = isDark ? 1.35 : 1.55;

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -arm);
    // Outer chevron branches
    ctx.moveTo(0, -arm * 0.64);
    ctx.lineTo(-3.2, -arm * 0.86);
    ctx.moveTo(0, -arm * 0.64);
    ctx.lineTo(3.2, -arm * 0.86);
    // Inner chevron branches
    ctx.moveTo(0, -arm * 0.36);
    ctx.lineTo(-2.1, -arm * 0.52);
    ctx.moveTo(0, -arm * 0.36);
    ctx.lineTo(2.1, -arm * 0.52);
    ctx.stroke();
    ctx.restore();
  }

  // Bright center glint
  ctx.fillStyle = isDark ? '#FFFFFF' : '#EBF3FC';
  ctx.beginPath();
  ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

/** Pre-renders a soft radial snow particle sprite onto an offscreen canvas. */
function buildDotSprite(isDark: boolean): HTMLCanvasElement {
  const size = 20;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const half = size / 2;
  if (isDark) {
    const g = ctx.createRadialGradient(half, half, 0.5, half, half, half);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    g.addColorStop(0.55, 'rgba(232, 242, 255, 0.72)');
    g.addColorStop(1, 'rgba(210, 228, 252, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(half, half, half, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Filled icy sprites keep Light snow visible without outlined bubble rims.
    const g = ctx.createRadialGradient(half - 1, half - 1, 0, half, half, half);
    g.addColorStop(0, 'rgba(241, 249, 255, 0.98)');
    g.addColorStop(0.45, 'rgba(163, 187, 210, 0.76)');
    g.addColorStop(1, 'rgba(139, 168, 197, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(half, half, half - 1, half - 2, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function createParticle(w: number, h: number, index: number, total: number, randomY: boolean): SnowflakeParticle {
  const ratio = index / Math.max(1, total);
  const kind: ParticleKind =
    ratio < 0.45
      ? 'distant'
      : ratio < 0.8
        ? 'mid'
        : ratio < 0.91
          ? 'foreground'
          : 'crystal';

  const r =
    kind === 'distant'
      ? 1.0 + Math.random() * 1.1
      : kind === 'mid'
        ? 2.2 + Math.random() * 1.9
        : kind === 'foreground'
          ? 4.2 + Math.random() * 2.5
          : 5.5 + Math.random() * 4.5;

  const vy =
    kind === 'distant'
      ? 13 + Math.random() * 11
      : kind === 'mid'
        ? 24 + Math.random() * 16
        : kind === 'foreground'
          ? 34 + Math.random() * 18
          : 20 + Math.random() * 14;

  const alpha =
    kind === 'distant'
      ? 0.3 + Math.random() * 0.25
      : kind === 'mid'
        ? 0.48 + Math.random() * 0.3
        : kind === 'foreground'
          ? 0.56 + Math.random() * 0.28
          : 0.52 + Math.random() * 0.32;

  return {
    x: Math.random() * w,
    y: randomY ? Math.random() * h : -r * 2 - Math.random() * 24,
    r,
    vy,
    vx: (Math.random() - 0.5) * (kind === 'distant' ? 5 : 11),
    swayAmp: kind === 'distant' ? 6 + Math.random() * 8 : 12 + Math.random() * 18,
    swayFreq: 0.45 + Math.random() * 0.75,
    phase: Math.random() * Math.PI * 2,
    alpha,
    kind,
    rot: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * 0.65,
  };
}

/**
 * Single controlled Canvas snowfall layer matching Magic Christmas Night's
 * multi-depth particle distribution (distant dots, middle flakes, soft foreground
 * particles, and 6-point crystal sprites). Shared seamlessly across startup & app.
 */
export const SnowfallLayer: React.FC<SnowfallLayerProps> = ({
  intensity,
  isDark = true,
}) => {
  const reducedMotion = useAppReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (intensity === 'off' || reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const crystalSprite = buildCrystalSprite(isDark);
    const dotSprite = buildDotSprite(isDark);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let lastMeasuredSize: FullViewportSize | null = null;
    let lastMeasuredScale = -1;
    let particles: SnowflakeParticle[] = [];
    let rafId = 0;
    let lastTs = performance.now();
    let lastPaintTs = 0;
    let slowFrames = 0;
    let activeScale = 1;
    let paused = document.hidden;

    const resize = (force = false) => {
      const nextSize = measureWindowFullViewport(canvas);
      if (!force && !hasViewportSizeChanged(lastMeasuredSize, nextSize) && lastMeasuredScale === activeScale) {
        return;
      }
      lastMeasuredSize = nextSize;
      lastMeasuredScale = activeScale;
      width = nextSize.width;
      height = nextSize.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_CANVAS_PIXELS * activeScale / Math.max(1, width * height)));
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      canvas.dataset.renderScale = String(activeScale);

      const spec = TARGET_COUNTS[intensity];
      const baseCount = width < 768 ? spec.mobile : spec.desktop;
      const target = Math.max(18, Math.round(baseCount * activeScale));
      canvas.dataset.particleCount = String(target);
      if (particles.length === 0) {
        particles = Array.from({ length: target }, (_, i) =>
          createParticle(width, height, i, target, true)
        );
      } else if (particles.length > target) {
        particles.length = target;
      } else {
        while (particles.length < target) {
          particles.push(createParticle(width, height, particles.length, target, true));
        }
      }
    };

    resize(true);
    const onResize = () => resize(false);

    const suspend = () => {
      paused = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = 0;
    };
    const resume = () => {
      if (document.hidden) return;
      paused = false;
      lastTs = performance.now();
      lastPaintTs = 0;
      resize(false);
      if (!rafId) rafId = window.requestAnimationFrame(step);
    };
    const onVisibility = () => document.hidden ? suspend() : resume();
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(canvas);
    window.addEventListener('resize', onResize, { passive: true });
    window.visualViewport?.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pagehide', suspend);
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', onVisibility);

    const step = (now: number) => {
      if (paused) {
        rafId = 0;
        return;
      }
      const paintInterval = activeScale < 1 ? 1000 / 30 : 0;
      if (paintInterval && now - lastPaintTs < paintInterval - 1) {
        rafId = window.requestAnimationFrame(step);
        return;
      }
      const rawDt = now - lastTs;
      lastPaintTs = now;
      lastTs = now;
      const dt = Math.min(0.05, Math.max(0.004, rawDt / 1000));

      // Adaptive performance guard: gently trim density if sustained frame drops occur
      if (rawDt > 38) {
        slowFrames += 1;
        if (slowFrames > 25 && activeScale > 0.45) {
          activeScale = activeScale === 1 ? 0.65 : 0.45;
          slowFrames = 0;
          resize();
        }
      } else if (slowFrames > 0) {
        slowFrames -= 1;
      }

      ctx.clearRect(0, 0, width, height);
      const tSec = now * 0.001;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.y += p.vy * dt;
        p.x += (p.vx + Math.sin(tSec * p.swayFreq + p.phase) * p.swayAmp) * dt;
        if (p.kind === 'crystal') {
          p.rot += p.vRot * dt;
        }

        if (p.y > height + p.r * 2 + 8) {
          p.y = -p.r * 2 - 4;
          p.x = Math.random() * width;
        } else if (p.x < -16) {
          p.x = width + 14;
        } else if (p.x > width + 16) {
          p.x = -14;
        }

        // Subtle readability attenuation in the center text reading band
        const centerDist = Math.abs(p.x / Math.max(1, width) - 0.5);
        const bandAtten = centerDist < 0.28 ? 0.84 : 1;
        ctx.globalAlpha = p.alpha * bandAtten;

        if (p.kind === 'crystal') {
          const drawSize = p.r * 2.15;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.drawImage(crystalSprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
          ctx.restore();
        } else {
          const drawSize = p.r * 2.1;
          ctx.drawImage(dotSprite, p.x - drawSize / 2, p.y - drawSize / 2, drawSize, drawSize);
        }
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(step);
    };

    if (!paused) {
      rafId = window.requestAnimationFrame(step);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      window.removeEventListener('pagehide', suspend);
      window.removeEventListener('pageshow', resume);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [intensity, isDark, reducedMotion]);

  if (intensity === 'off' || reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      data-testid="seasonal-snowfall-canvas"
      aria-hidden="true"
      className="seasonal-snowfall-canvas pointer-events-none fixed inset-0 z-[125] w-full"
    />
  );
};
