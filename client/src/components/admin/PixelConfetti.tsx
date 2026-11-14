import React, { useEffect, useRef } from 'react';

export interface PixelConfettiProps {
  active: boolean;
  onComplete?: () => void;
  durationMs?: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  alpha: number;
}

const ARCADE_COLORS = ['#00ffcc', '#ff007f', '#a855f7', '#fcee0a', '#10b981', '#38bdf8'];

/**
 * PixelConfetti
 * High-performance, lightweight 2D canvas pixel burst.
 * Triggers strictly upon confirmed operator action success.
 * Completely bypassed under prefers-reduced-motion.
 */
export const PixelConfetti: React.FC<PixelConfettiProps> = ({
  active,
  onComplete,
  durationMs = 1400,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;

    // Check reduced motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      onComplete?.();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Resize canvas to viewport
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    // Create 45 discrete pixel particles
    const particles: Particle[] = [];
    const originX = window.innerWidth / 2;
    const originY = Math.min(window.innerHeight * 0.35, 300);

    for (let i = 0; i < 48; i++) {
      const angle = (Math.PI * 2 * i) / 48 + (Math.random() - 0.5) * 0.5;
      const speed = 4 + Math.random() * 8;
      particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3,
        size: Math.floor(4 + Math.random() * 6), // Pixel block size (4px - 9px)
        color: ARCADE_COLORS[Math.floor(Math.random() * ARCADE_COLORS.length)],
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.2,
        alpha: 1,
      });
    }

    let animId: number;
    const startTime = performance.now();

    const render = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.25; // gravity
        p.vx *= 0.98; // drag
        p.rotation += p.vRot;
        p.alpha = Math.max(0, 1 - progress * 1.15);

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        // Draw crisp pixel square (no anti-aliased blur)
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      }

      if (progress < 1) {
        animId = requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        onComplete?.();
      }
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      if (ctx && canvas) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
  }, [active, durationMs, onComplete]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-[100]"
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    />
  );
};

