import { useEffect, useRef } from 'react';
import { drawFlatSoccerBall2D } from '../stage/soccerBall2d';

interface SpinningGameBallProps {
  className?: string;
}

/**
 * Animasi bola sepak berotasi terus-menerus menggunakan geometri bola permainan asli
 * (truncated icosahedron 12 segilima hitam + 20 segienam putih gaya flat graphic design).
 */
export function SpinningGameBall({ className = '' }: SpinningGameBallProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 112;
    canvas.width = size;
    canvas.height = size;
    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.42;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const drawBallFrame = (tSec: number) => {
      ctx.clearRect(0, 0, size, size);
      drawFlatSoccerBall2D(ctx, cx, cy, r, {
        yaw: tSec * 1.45,
        pitch: 0.35 + Math.sin(tSec * 0.85) * 0.22,
        roll: tSec * 0.55,
        outlineWidth: 4.5,
        seamWidth: 2.1,
      });
    };

    drawBallFrame(0.4);
    if (prefersReducedMotion) return;

    let rafId = 0;
    let lastDraw = 0;
    const start = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastDraw < 33) return;
      lastDraw = now;
      drawBallFrame((now - start) / 1000);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="title-rotating-ball"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
}
