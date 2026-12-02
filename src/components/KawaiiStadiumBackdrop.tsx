import { useEffect, useRef } from 'react';
import { evaluateCutawayTimeline } from '../game/cinematicCamera';
import { evaluateSkyCycle, type SkyPalette } from '../stage/skyCycle';
import {
  computeHitTargetScreenX,
  drawParadeBallHitReaction,
  drawUrbanConvoy,
  drawUrbanSkyline,
  type ParadeHitTargetKind,
} from '../stage/urbanParallax';

export interface ParadeCutawayState {
  active: boolean;
  startedAtMs: number;
  enterMs: number;
  holdMs: number;
  exitMs: number;
  hitKind: ParadeHitTargetKind;
  invariantWorldUnits: number;
  hitScreenX: number;
  hitLabel: string;
}

export interface ParallaxCameraOffset {
  x: number;
  y: number;
  zoom: number;
  celebratingUntilMs: number;
  sky?: SkyPalette;
  convoyTimeSec?: number;
  urbanUnit?: number;
  viewportW?: number;
  cutaway?: ParadeCutawayState | null;
}

interface KawaiiStadiumBackdropProps {
  offsetRef: React.MutableRefObject<ParallaxCameraOffset>;
  isSoftwareGl: boolean;
}

const STARS = Array.from({ length: 42 }, (_, i) => ({
  x: ((i * 197 + 31) % 1000) / 1000,
  y: ((i * 313 + 17) % 440) / 1000,
  size: 1.2 + (i % 3) * 0.85,
  twinkleSpeed: 1.8 + (i % 5) * 0.7,
  phase: i * 1.13,
  isSparkle: i % 6 === 0,
}));

function drawSmilingCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  withFace: boolean,
  cloudTint: string,
  cloudShade: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.fillStyle = cloudShade;
  ctx.beginPath();
  ctx.arc(-28, 7, 22, 0, Math.PI * 2);
  ctx.arc(0, 0, 29, 0, Math.PI * 2);
  ctx.arc(28, 7, 21, 0, Math.PI * 2);
  ctx.roundRect(-38, 6, 76, 22, 11);
  ctx.fill();

  ctx.fillStyle = cloudTint;
  ctx.beginPath();
  ctx.arc(-26, 3, 21, 0, Math.PI * 2);
  ctx.arc(0, -4, 28, 0, Math.PI * 2);
  ctx.arc(26, 3, 20, 0, Math.PI * 2);
  ctx.roundRect(-36, 2, 72, 21, 10);
  ctx.fill();

  if (withFace) {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(-9, 3, 2.2, 0, Math.PI * 2);
    ctx.arc(9, 3, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-15, 7.5, 4, 2.2, 0, 0, Math.PI * 2);
    ctx.ellipse(15, 7.5, 4, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 5, 4.2, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBirdFlock(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  px: number,
  alpha: number
): void {
  if (alpha <= 0.04) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const cycleW = w + 280;
  const leaderX = ((t * 22 - px * 16) % cycleW) - 140;
  const leaderY = h * 0.22 + Math.sin(t * 0.55) * 10;

  const offsets = [
    { dx: 0, dy: 0, s: 1.0 },
    { dx: -24, dy: -11, s: 0.92 },
    { dx: -28, dy: 12, s: 0.88 },
    { dx: -48, dy: -20, s: 0.85 },
    { dx: -54, dy: 23, s: 0.82 },
    { dx: -74, dy: -28, s: 0.78 },
  ];

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';

  for (let i = 0; i < offsets.length; i++) {
    const b = offsets[i];
    const bx = leaderX + b.dx;
    const by = leaderY + b.dy;
    const flap = Math.sin(t * 6.2 + i * 0.8) * 5 * b.s;

    ctx.beginPath();
    ctx.moveTo(bx - 9 * b.s, by - flap);
    ctx.quadraticCurveTo(bx - 4 * b.s, by - 4 * b.s, bx, by);
    ctx.quadraticCurveTo(bx + 4 * b.s, by - 4 * b.s, bx + 9 * b.s, by - flap);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAirplane(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  px: number,
  nightAmount: number
): void {
  const cycleW = w + 360;
  const x = ((t * 28 + w * 0.35 - px * 18) % cycleW) - 180;
  const y = h * 0.13 + Math.sin(t * 0.45) * 5;

  ctx.save();
  ctx.translate(x, y);

  // Jejak asap tipis di belakang pesawat
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 - nightAmount * 0.18})`;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(-24, 2);
  ctx.lineTo(-105, 5);
  ctx.stroke();
  ctx.setLineDash([]);

  // Ekor & Sayap belakang
  ctx.fillStyle = '#FB7185';
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(-27, -11);
  ctx.lineTo(-15, -11);
  ctx.lineTo(-11, 0);
  ctx.closePath();
  ctx.fill();

  // Badan pesawat
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-22, -6, 44, 13, 7);
  ctx.fill();
  ctx.stroke();

  // Jendela kabin
  ctx.fillStyle = '#38BDF8';
  for (let wx = -8; wx <= 10; wx += 6) {
    ctx.beginPath();
    ctx.arc(wx, -0.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sayap utama
  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  ctx.moveTo(-4, 2);
  ctx.lineTo(8, 2);
  ctx.lineTo(1, 13);
  ctx.lineTo(-9, 13);
  ctx.closePath();
  ctx.fill();

  // Baling-baling hidung + lampu navigasi malam
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 2;
  const propH = 5 + Math.abs(Math.sin(t * 32)) * 6;
  ctx.beginPath();
  ctx.moveTo(23, -propH);
  ctx.lineTo(23, propH);
  ctx.stroke();

  if (nightAmount > 0.15 && Math.sin(t * 8) > 0) {
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(-20, -10, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawHotAirBalloon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  colorA: string,
  colorB: string,
  nightAmount: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Tali keranjang
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-6, 16);
  ctx.lineTo(-4, 27);
  ctx.moveTo(6, 16);
  ctx.lineTo(4, 27);
  ctx.stroke();

  // Cahaya pembakar saat senja/malam
  if (nightAmount > 0.1) {
    ctx.fillStyle = `rgba(251, 191, 36, ${nightAmount * 0.75})`;
    ctx.beginPath();
    ctx.arc(0, 17, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Keranjang
  ctx.fillStyle = '#D97706';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-6, 26, 12, 9, 2);
  ctx.fill();
  ctx.stroke();

  // Balon utama
  ctx.fillStyle = colorA;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, -4, 19, Math.PI * 0.88, Math.PI * 2.12);
  ctx.lineTo(7, 16);
  ctx.lineTo(-7, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Garis belang balon
  ctx.fillStyle = colorB;
  ctx.beginPath();
  ctx.ellipse(0, -3, 8, 19, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function KawaiiStadiumBackdrop({
  offsetRef,
  isSoftwareGl,
}: KawaiiStadiumBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastDrawMs = 0;
    let lastAttrMs = 0;
    const startMs = performance.now();
    const minFrameMs = isSoftwareGl ? 50 : 16;
    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const skyTimeOffset = Number(params?.get('skyTime') || 0) || 0;
    const convoyTimeOffset = Number(params?.get('convoyTime') || 0) || 0;

    const draw = (nowMs: number, force = false) => {
      if (!force && nowMs - lastDrawMs < minFrameMs) return;
      lastDrawMs = nowMs;

      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const t = (nowMs - startMs) / 1000;
      const sky = evaluateSkyCycle(t + skyTimeOffset);
      const off = offsetRef.current;
      off.sky = sky;
      const px = off.x;
      const py = off.y;
      const baseZoomScale = 1 + off.zoom * 0.06;

      const isPortrait = w / Math.max(1, h) < 0.85;
      const urbanUnit = Math.max(0.74, Math.min(1.1, h / 760));
      const baseHorizonY = h * (isPortrait ? 0.625 : 0.56) + py * 12;
      const baseStreetY = baseHorizonY - (isPortrait ? 55 : 70) * urbanUnit;
      const convoyTime = t + convoyTimeOffset;

      off.convoyTimeSec = convoyTime;
      off.urbanUnit = urbanUnit;
      off.viewportW = w;

      let cutawayZoomBlend = 0;
      let cutawayLetterbox = 0;
      let cutawayTargetX = w * 0.5;
      let cutawayAgeSec = 0;
      let activeCutaway = off.cutaway && off.cutaway.active ? off.cutaway : null;

      if (activeCutaway) {
        const tl = evaluateCutawayTimeline(nowMs, activeCutaway);
        if (tl.done) {
          off.cutaway = null;
          activeCutaway = null;
        } else {
          cutawayZoomBlend = tl.zoomBlend;
          cutawayLetterbox = tl.letterboxAlpha;
          cutawayAgeSec = tl.ageMs / 1000;
          cutawayTargetX = computeHitTargetScreenX(
            activeCutaway.invariantWorldUnits,
            convoyTime,
            urbanUnit,
            px * 28
          );
        }
      }

      const closeupZoom = isPortrait ? 2.45 : 3.15;
      const zoomScale = baseZoomScale + (closeupZoom - baseZoomScale) * cutawayZoomBlend;
      const focusY = baseStreetY - 26 * urbanUnit;
      const pivotX = w * 0.5 + (cutawayTargetX - w * 0.5) * cutawayZoomBlend;
      const pivotY = h * 0.52 + (focusY - h * 0.52) * cutawayZoomBlend;

      if (nowMs - lastAttrMs > 120) {
        lastAttrMs = nowMs;
        canvas.dataset.skyPhase = sky.phase;
        canvas.dataset.cutawayActive = activeCutaway ? '1' : '0';
        canvas.dataset.cutawayTarget = activeCutaway ? activeCutaway.hitKind : 'none';
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.translate(w * 0.5, h * 0.52);
      ctx.scale(zoomScale, zoomScale);
      ctx.translate(-pivotX, -pivotY);

      // 1. Gradien Langit Dinamis (Siang -> Sore -> Malam -> Pagi)
      const horizonY = baseHorizonY;
      const skyGrad = ctx.createLinearGradient(0, -120, 0, horizonY);
      skyGrad.addColorStop(0, sky.skyTop);
      skyGrad.addColorStop(0.6, sky.skyMid);
      skyGrad.addColorStop(1, sky.skyHorizon);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-360, -180, w + 720, horizonY + 240);

      // 2. Bintang Berkelip saat Sore/Malam
      if (sky.starAlpha > 0.02) {
        for (const st of STARS) {
          const sx = st.x * w - px * 5;
          const sy = st.y * h;
          const twinkle = 0.45 + 0.55 * Math.sin(t * st.twinkleSpeed + st.phase);
          ctx.fillStyle = `rgba(255, 255, 240, ${(sky.starAlpha * twinkle).toFixed(3)})`;
          if (st.isSparkle) {
            ctx.beginPath();
            ctx.moveTo(sx, sy - st.size * 2.2);
            ctx.lineTo(sx + st.size * 0.6, sy - st.size * 0.6);
            ctx.lineTo(sx + st.size * 2.2, sy);
            ctx.lineTo(sx + st.size * 0.6, sy + st.size * 0.6);
            ctx.lineTo(sx, sy + st.size * 2.2);
            ctx.lineTo(sx - st.size * 0.6, sy + st.size * 0.6);
            ctx.lineTo(sx - st.size * 2.2, sy);
            ctx.lineTo(sx - st.size * 0.6, sy - st.size * 0.6);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(sx, sy, st.size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 3. Matahari Tersenyum (Pagi/Siang/Sore)
      if (sky.sunAlpha > 0.03) {
        const sunX = w * sky.sunXNorm - px * 10;
        const sunY = h * sky.sunYNorm + py * 6;
        ctx.save();
        ctx.globalAlpha = sky.sunAlpha;
        ctx.translate(sunX, sunY);
        ctx.fillStyle = sky.sunGlowColor;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = sky.sunColor;
        ctx.beginPath();
        ctx.arc(0, 0, 35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#92400E';
        ctx.beginPath();
        ctx.arc(-9, -2, 2.4, 0, Math.PI * 2);
        ctx.arc(9, -2, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 3, 5.8, 0.15, Math.PI - 0.15);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Bulan Tersenyum & Kawah Lucu (Malam)
      if (sky.moonAlpha > 0.03) {
        const moonX = w * sky.moonXNorm - px * 8;
        const moonY = h * sky.moonYNorm + py * 5;
        ctx.save();
        ctx.globalAlpha = sky.moonAlpha;
        ctx.translate(moonX, moonY);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(203, 213, 225, 0.5)';
        ctx.beginPath();
        ctx.arc(-11, -10, 5, 0, Math.PI * 2);
        ctx.arc(13, 8, 4, 0, Math.PI * 2);
        ctx.fill();
        // Wajah bulan
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(-7, -2, 2.2, 0, Math.PI * 2);
        ctx.arc(7, -2, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 3, 5, 0.2, Math.PI - 0.2);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Balon Udara Melintas Pelan
      const balloonCycle = w + 260;
      const b1x = ((w * 0.22 + t * 6.5 - px * 11) % balloonCycle) - 130;
      const b1y = h * 0.23 + Math.sin(t * 0.5) * 7 + py * 5;
      drawHotAirBalloon(ctx, b1x, b1y, 0.92, '#FB7185', '#FEF08A', sky.floodlightAlpha);

      const b2x = w - (((w * 0.15 + t * 4.8 + px * 9) % balloonCycle) - 130);
      const b2y = h * 0.29 + Math.cos(t * 0.45) * 6 + py * 4;
      drawHotAirBalloon(ctx, b2x, b2y, 0.72, '#38BDF8', '#FFFFFF', sky.floodlightAlpha);

      // 6. Pesawat Melintas & Sekawanan Burung
      drawAirplane(ctx, w, h, t, px, sky.floodlightAlpha);
      drawBirdFlock(ctx, w, h, t, px, Math.max(0.12, 1 - sky.starAlpha * 0.9));

      // 7. Awan-awan Kawaii Berlapis (bergerak halus & pelan)
      const cloudDefs = [
        { baseX: 0.14, y: 0.17, scale: 1.05, speed: 3.4, face: true },
        { baseX: 0.44, y: 0.11, scale: 0.82, speed: 2.3, face: false },
        { baseX: 0.68, y: 0.22, scale: 0.96, speed: 2.9, face: true },
        { baseX: 0.92, y: 0.27, scale: 0.72, speed: 1.9, face: false },
      ];
      for (const c of cloudDefs) {
        const cx = ((c.baseX * w + t * c.speed - px * 13) % (w + 180)) - 90;
        const cy = h * c.y + Math.sin(t * 0.55 + c.baseX * 10) * 3 + py * 6;
        drawSmilingCloud(
          ctx,
          cx < -90 ? cx + w + 180 : cx,
          cy,
          c.scale,
          c.face,
          sky.cloudTint,
          sky.cloudShade
        );
      }

      // 8. Siluet Gedung Perkotaan (warna bertransisi mengikuti waktu) & Konvoi Animasi Parallax Perkotaan
      const streetY = baseStreetY;
      const convoyMargin = activeCutaway ? 320 : 90;
      drawUrbanSkyline(ctx, w, streetY, horizonY, urbanUnit, px, sky, convoyTime);
      drawUrbanConvoy(ctx, w, streetY, urbanUnit, convoyTime, px, sky, convoyMargin);

      if (activeCutaway) {
        drawParadeBallHitReaction(
          ctx,
          cutawayTargetX,
          streetY - 2,
          urbanUnit,
          cutawayAgeSec,
          activeCutaway.hitKind
        );
      }

      // 9. Lapisan Rumput Cakrawala Menyatu dengan Lapangan 3D
      const turfGrad = ctx.createLinearGradient(0, horizonY - 4, 0, h + 120);
      turfGrad.addColorStop(0, sky.phase === 'night' ? '#15803D' : '#4ADE80');
      turfGrad.addColorStop(1, sky.phase === 'night' ? '#166534' : '#22C55E');
      ctx.fillStyle = turfGrad;
      ctx.fillRect(-360, horizonY - 4, w + 720, h - horizonY + 240);

      ctx.restore();

      // 10. Bilah Letterbox Sinematik atas-bawah saat Cutaway Close-Up Pawai Sound Horeg
      if (cutawayLetterbox > 0.01) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const barH = Math.round(h * 0.095 * cutawayLetterbox);
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, w, barH);
        ctx.fillRect(0, h - barH, w, barH);

        if (activeCutaway && cutawayAgeSec < 0.35) {
          const flashAlpha = (1 - cutawayAgeSec / 0.35) * 0.18;
          ctx.fillStyle = `rgba(255, 250, 220, ${flashAlpha.toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.restore();
      }
    };

    draw(performance.now(), true);

    const tick = (now: number) => {
      draw(now, false);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    const onResize = () => draw(performance.now(), true);
    window.addEventListener('resize', onResize);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [offsetRef, isSoftwareGl]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="kawaii-stadium-backdrop"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
