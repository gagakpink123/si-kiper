import type { SkyPalette } from './skyCycle';
import { drawFlatSoccerBall2D } from './soccerBall2d';

export type UrbanSceneId = 'sound_horeg';

export interface UrbanSceneDescriptor {
  id: UrbanSceneId;
  label: string;
  widthUnits: number;
  gapAfterUnits: number;
}

export const CONVOY_SCENE_GAP_UNITS = 0;

export const URBAN_SCENES: ReadonlyArray<UrbanSceneDescriptor> = [
  {
    id: 'sound_horeg',
    label: 'Truk Sound Horeg Malang',
    widthUnits: 760,
    gapAfterUnits: CONVOY_SCENE_GAP_UNITS,
  },
];

export const TOTAL_CONVOY_WIDTH_UNITS = URBAN_SCENES.reduce(
  (sum, s) => sum + s.widthUnits + s.gapAfterUnits,
  0
);

// Kecepatan konvoi dibuat sedikit lebih lambat agar parade penari & bendera makin nyaman dinikmati
export const CONVOY_SCROLL_SPEED_UNITS_PER_SEC = 18;

export interface ScenePlacement {
  id: UrbanSceneId;
  x: number;
  width: number;
}

export function safeMod(value: number, span: number): number {
  if (span <= 0) return 0;
  return ((value % span) + span) % span;
}

/**
 * Menghitung posisi X parade Sound Horeg yang bergulir pelan dari kanan ke kiri
 * tanpa jeda (gap = 0) sehingga membentuk looping tak berujung.
 */
export function computeConvoyPlacements(
  viewportW: number,
  elapsedSec: number,
  unit: number,
  cameraParallaxX = 0,
  marginUnits = 90
): ScenePlacement[] {
  const totalW = TOTAL_CONVOY_WIDTH_UNITS * unit;
  const scrollPx = elapsedSec * CONVOY_SCROLL_SPEED_UNITS_PER_SEC * unit + cameraParallaxX;
  const margin = marginUnits * unit;
  const placements: ScenePlacement[] = [];

  let cursorUnits = 0;
  for (const scene of URBAN_SCENES) {
    const segW = scene.widthUnits * unit;
    let x = safeMod(cursorUnits * unit - scrollPx, totalW);
    while (x > -margin) {
      x -= totalW;
    }
    while (x < viewportW + margin) {
      if (x + segW > -margin) {
        placements.push({ id: scene.id, x, width: segW });
      }
      x += totalW;
    }
    cursorUnits += scene.widthUnits + scene.gapAfterUnits;
  }

  return placements;
}

/**
 * Mengembalikan ID adegan konvoi aktif ('sound_horeg') untuk sinkronisasi audio latar.
 */
export function getCenterUrbanScene(
  _viewportW: number,
  _elapsedSec: number,
  _unit: number,
  _cameraParallaxX = 0
): UrbanSceneId {
  return 'sound_horeg';
}

function getContrastDetailColor(silColor: string): string {
  const hex = silColor.replace('#', '');
  const n = parseInt(hex, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.55 ? '#334155' : '#94A3B8';
}

function isBrightSilhouette(silColor: string): boolean {
  const hex = silColor.replace('#', '');
  const n = parseInt(hex, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55;
}

interface BuildingDef {
  w: number;
  h: number;
  style: 'flat' | 'stepped' | 'spire' | 'monas' | 'dome';
  windows: boolean;
}

const FAR_BUILDINGS: ReadonlyArray<BuildingDef> = [
  { w: 56, h: 118, style: 'flat', windows: false },
  { w: 44, h: 148, style: 'spire', windows: false },
  { w: 68, h: 102, style: 'stepped', windows: false },
  { w: 40, h: 168, style: 'monas', windows: false },
  { w: 60, h: 124, style: 'flat', windows: false },
  { w: 50, h: 104, style: 'dome', windows: false },
  { w: 66, h: 140, style: 'stepped', windows: false },
  { w: 46, h: 120, style: 'spire', windows: false },
];

const NEAR_BUILDINGS: ReadonlyArray<BuildingDef> = [
  { w: 48, h: 86, style: 'flat', windows: true },
  { w: 56, h: 112, style: 'stepped', windows: true },
  { w: 42, h: 76, style: 'flat', windows: true },
  { w: 62, h: 126, style: 'spire', windows: true },
  { w: 52, h: 94, style: 'dome', windows: true },
  { w: 46, h: 82, style: 'flat', windows: true },
  { w: 58, h: 106, style: 'stepped', windows: true },
];

function drawBuildingShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  bw: number,
  bh: number,
  style: BuildingDef['style'],
  fillColor: string,
  windowColor: string,
  windowAlpha: number,
  drawWindows: boolean,
  seed: number
): void {
  ctx.fillStyle = fillColor;

  if (style === 'monas') {
    const pedW = bw * 0.72;
    const pedH = bh * 0.24;
    ctx.fillRect(x + (bw - pedW) * 0.5, baseY - pedH, pedW, pedH);
    const shaftW = bw * 0.24;
    ctx.beginPath();
    ctx.moveTo(x + (bw - shaftW * 1.3) * 0.5, baseY - pedH);
    ctx.lineTo(x + (bw - shaftW * 0.7) * 0.5, baseY - bh * 0.88);
    ctx.lineTo(x + (bw + shaftW * 0.7) * 0.5, baseY - bh * 0.88);
    ctx.lineTo(x + (bw + shaftW * 1.3) * 0.5, baseY - pedH);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x + bw * 0.26, baseY - bh * 0.9, bw * 0.48, bh * 0.05);
    ctx.beginPath();
    ctx.moveTo(x + bw * 0.5, baseY - bh);
    ctx.lineTo(x + bw * 0.42, baseY - bh * 0.9);
    ctx.lineTo(x + bw * 0.58, baseY - bh * 0.9);
    ctx.closePath();
    ctx.fill();
    return;
  }

  ctx.beginPath();
  ctx.roundRect(x, baseY - bh, bw, bh + 2, [4, 4, 0, 0]);
  ctx.fill();

  if (style === 'stepped') {
    const capW = bw * 0.62;
    const capH = bh * 0.16;
    ctx.fillRect(x + (bw - capW) * 0.5, baseY - bh - capH, capW, capH + 2);
  } else if (style === 'spire') {
    const capW = bw * 0.5;
    ctx.fillRect(x + (bw - capW) * 0.5, baseY - bh - bh * 0.1, capW, bh * 0.12);
    ctx.fillRect(x + bw * 0.48, baseY - bh - bh * 0.26, bw * 0.05, bh * 0.18);
  } else if (style === 'dome') {
    ctx.beginPath();
    ctx.arc(x + bw * 0.5, baseY - bh, bw * 0.36, Math.PI, 0);
    ctx.fill();
  }

  if (drawWindows && windowAlpha > 0.04) {
    ctx.save();
    ctx.fillStyle = windowColor;
    const cols = Math.max(2, Math.floor(bw / 13));
    const rows = Math.max(3, Math.floor((bh - 14) / 14));
    const winW = Math.max(3, (bw - 12) / (cols * 1.7));
    const winH = Math.max(4, winW * 1.25);
    const padX = (bw - cols * winW * 1.55) * 0.5 + winW * 0.25;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hash = (seed * 31 + r * 17 + c * 13) % 7;
        if (hash === 0 || hash === 4) continue;
        ctx.globalAlpha = windowAlpha * (hash === 2 ? 0.55 : 0.92);
        const wx = x + padX + c * winW * 1.55;
        const wy = baseY - bh + 9 + r * (winH + 6);
        if (wy + winH < baseY - 6) {
          ctx.fillRect(wx, wy, winW, winH);
        }
      }
    }
    ctx.restore();
  }
}

/**
 * Menggambar dua lapis siluet gedung perkotaan dengan warna yang bertransisi mengikuti waktu langit.
 */
export function drawUrbanSkyline(
  ctx: CanvasRenderingContext2D,
  w: number,
  streetY: number,
  horizonY: number,
  unit: number,
  px: number,
  sky: SkyPalette,
  scrollTimeSec: number
): void {
  // Lapisan 1: Siluet gedung jauh (parallax sangat pelan & halus)
  const farSpan = FAR_BUILDINGS.reduce((acc, b) => acc + (b.w + 8) * unit, 0);
  const farShift = safeMod(px * 12 + scrollTimeSec * 2.2 * unit, farSpan);
  let fx = -farShift - farSpan;
  let farIdx = 0;
  while (fx < w + farSpan) {
    const b = FAR_BUILDINGS[farIdx % FAR_BUILDINGS.length];
    const bw = b.w * unit;
    const bh = b.h * unit;
    if (fx + bw > -40 && fx < w + 40) {
      drawBuildingShape(
        ctx,
        fx,
        streetY + 4,
        bw,
        bh,
        b.style,
        sky.cityBack,
        sky.cityWindow,
        sky.cityWindowAlpha * 0.35,
        false,
        farIdx
      );
    }
    fx += bw + 8 * unit;
    farIdx++;
  }

  // Lapisan 2: Siluet gedung dekat dengan jendela menyala saat senja/malam
  const nearSpan = NEAR_BUILDINGS.reduce((acc, b) => acc + (b.w + 6) * unit, 0);
  const nearShift = safeMod(px * 22 + scrollTimeSec * 4.5 * unit, nearSpan);
  let nx = -nearShift - nearSpan;
  let nearIdx = 0;
  while (nx < w + nearSpan) {
    const b = NEAR_BUILDINGS[nearIdx % NEAR_BUILDINGS.length];
    const bw = b.w * unit;
    const bh = b.h * unit;
    if (nx + bw > -40 && nx < w + 40) {
      drawBuildingShape(
        ctx,
        nx,
        streetY + 3,
        bw,
        bh,
        b.style,
        sky.cityFront,
        sky.cityWindow,
        sky.cityWindowAlpha,
        b.windows,
        nearIdx + 11
      );
    }
    nx += bw + 6 * unit;
    nearIdx++;
  }

  // Jalan layang / jalur perkotaan di depan gedung agar seluruh adegan terlihat jelas
  const roadH = Math.max(9, Math.round(10 * unit));
  ctx.fillStyle = sky.roadColor;
  ctx.fillRect(-40, streetY - roadH + 2, w + 80, roadH);

  // Marka jalan putus-putus bergerak pelan ke kiri selaras konvoi
  const dashStep = 34 * unit;
  const dashShift = safeMod(
    scrollTimeSec * CONVOY_SCROLL_SPEED_UNITS_PER_SEC * unit + px * 28,
    dashStep
  );
  ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
  for (let dx = -dashStep - dashShift; dx < w + dashStep; dx += dashStep) {
    ctx.fillRect(dx, streetY - roadH * 0.48, 13 * unit, Math.max(1.5, 2 * unit));
  }

  // Dinding pembatas jalan layang hingga cakrawala rumput
  const wallH = Math.max(6, horizonY - streetY + 6);
  ctx.fillStyle = sky.cityFront;
  ctx.fillRect(-40, streetY, w + 80, wallH);

  ctx.fillStyle = sky.cityBack;
  ctx.fillRect(-40, streetY, w + 80, Math.max(2, 2.5 * unit));
}

function drawWheelWithHub(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  tireColor: string,
  hubColor: string
): void {
  ctx.fillStyle = tireColor;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hubColor;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.46, 0, Math.PI * 2);
  ctx.fill();
}

// Adegan kemacetan, darurat, demo terpisah & balap liar telah dihapus;
// elemen demonstran & bendera kini dipadukan langsung ke dalam parade Sound Horeg.

function drawFemaleSoundHoregDancer(
  ctx: CanvasRenderingContext2D,
  dx: number,
  groundY: number,
  u: number,
  t: number,
  index: number,
  sil: string
): void {
  const detail = getContrastDetailColor(sil);
  const scarfColor = index % 2 === 0 ? '#FB7185' : '#FACC15';
  const jarikAccent = index % 2 === 0 ? '#F59E0B' : '#38BDF8';

  const hipSway = Math.sin(t * 4.6) * 2.8 * u;
  const hop = Math.abs(Math.sin(t * 4.6)) * 2.4 * u;
  const armWave = Math.sin(t * 4.6) * 4.8 * u;
  const hairSway = Math.cos(t * 4.6) * 2.8 * u;
  const base = groundY - hop;
  const cx = dx + hipSway * 0.45;

  // 1. Rambut panjang terurai menjuntai dari kepala melewati bahu hingga punggung
  ctx.fillStyle = sil;
  ctx.beginPath();
  ctx.moveTo(cx - 4.2 * u, base - 32.5 * u);
  ctx.quadraticCurveTo(
    cx - 7.8 * u + hairSway * 0.4,
    base - 25 * u,
    cx - 5.8 * u + hairSway,
    base - 15 * u
  );
  ctx.lineTo(cx - 1.8 * u + hairSway * 0.7, base - 16.5 * u);
  ctx.lineTo(cx + 2.2 * u + hairSway * 0.7, base - 16.5 * u);
  ctx.lineTo(cx + 6.2 * u + hairSway, base - 15 * u);
  ctx.quadraticCurveTo(
    cx + 7.8 * u + hairSway * 0.4,
    base - 25 * u,
    cx + 4.2 * u,
    base - 32.5 * u
  );
  ctx.closePath();
  ctx.fill();

  // 2. Kepala penari wanita
  ctx.beginPath();
  ctx.arc(cx, base - 31.5 * u, 3.9 * u, 0, Math.PI * 2);
  ctx.fill();

  // 3. Kebaya pas badan + pinggang ramping + kain jarik panjang hingga mata kaki
  ctx.beginPath();
  ctx.moveTo(cx - 4 * u, base - 27 * u);
  ctx.lineTo(cx + 4 * u, base - 27 * u);
  ctx.lineTo(cx + 3 * u, base - 18.5 * u);
  ctx.lineTo(cx - 3 * u, base - 18.5 * u);
  ctx.closePath();
  ctx.fill();

  // Kain jarik panjang (rok lilit)
  ctx.beginPath();
  ctx.moveTo(cx - 3.4 * u, base - 18.5 * u);
  ctx.lineTo(cx + 3.4 * u, base - 18.5 * u);
  ctx.lineTo(cx + 5.2 * u + hipSway * 0.2, base - 2 * u);
  ctx.lineTo(cx - 4.8 * u + hipSway * 0.2, base - 2 * u);
  ctx.closePath();
  ctx.fill();

  // Kaki di bawah kain jarik
  ctx.fillRect(cx - 3.2 * u, base - 2.4 * u, 2.3 * u, 2.4 * u);
  ctx.fillRect(cx + 1 * u, base - 2.4 * u, 2.3 * u, 2.4 * u);

  // Motif tepi batik kain jarik & stagen pinggang
  ctx.fillStyle = jarikAccent;
  ctx.fillRect(cx - 4.3 * u + hipSway * 0.18, base - 5.2 * u, 9 * u, 2.2 * u);
  ctx.fillStyle = scarfColor;
  ctx.fillRect(cx - 3.6 * u, base - 19.2 * u, 7.2 * u, 2.3 * u);

  // 4. Lengan menari kompak + selendang kain menjuntai alami dari pergelangan & pinggang
  ctx.strokeStyle = sil;
  ctx.lineWidth = 2.2 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 3.5 * u, base - 25.5 * u);
  ctx.lineTo(cx - 7.5 * u, base - 23 * u);
  ctx.lineTo(cx - 10 * u, base - 27.5 * u + armWave);
  ctx.moveTo(cx + 3.5 * u, base - 25.5 * u);
  ctx.lineTo(cx + 7.5 * u, base - 23 * u);
  ctx.lineTo(cx + 10 * u, base - 27.5 * u - armWave);
  ctx.stroke();

  // Selendang kain meruncing berkibar ke bawah dari pinggang & bahu
  ctx.fillStyle = scarfColor;
  ctx.beginPath();
  ctx.moveTo(cx - 3.5 * u, base - 18 * u);
  ctx.lineTo(cx - 9.5 * u, base - 9 * u + armWave * 0.35);
  ctx.lineTo(cx - 6.5 * u, base - 8.5 * u + armWave * 0.35);
  ctx.lineTo(cx - 2 * u, base - 17.5 * u);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx + 3.5 * u, base - 18 * u);
  ctx.lineTo(cx + 9.5 * u, base - 9 * u - armWave * 0.35);
  ctx.lineTo(cx + 6.5 * u, base - 8.5 * u - armWave * 0.35);
  ctx.lineTo(cx + 2 * u, base - 17.5 * u);
  ctx.closePath();
  ctx.fill();

  // Garis tipis pemisah helai rambut panjang
  ctx.strokeStyle = detail;
  ctx.lineWidth = 0.85 * u;
  ctx.beginPath();
  ctx.moveTo(cx - 4.5 * u, base - 28 * u);
  ctx.lineTo(cx - 5 * u + hairSway * 0.5, base - 18 * u);
  ctx.moveTo(cx + 4.5 * u, base - 28 * u);
  ctx.lineTo(cx + 5 * u + hairSway * 0.5, base - 18 * u);
  ctx.stroke();
}

const MIXED_FLAG_COLORS = [
  '#EF4444',
  '#FACC15',
  '#38BDF8',
  '#22C55E',
  '#FB7185',
  '#A855F7',
  '#FB923C',
] as const;

function crowdHash(index: number, salt: number): number {
  let v = ((index + 1) * 73856093) ^ ((salt + 1) * 19349663);
  v = ((v >>> 16) ^ v) * 0x45d9f3b;
  v = (v >>> 16) ^ v;
  return Math.abs(v);
}

/**
 * Menggambar tiang & bendera (segitiga warna-warni atau Merah Putih Indonesia)
 * yang dikibarkan mengayun ke depan dan ke belakang secara ritmis.
 */
function drawForwardBackWavingFlag(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  u: number,
  t: number,
  phase: number,
  poleLen: number,
  kind: 'triangle' | 'indonesia',
  colorHex: string,
  poleColor: string
): void {
  // Ayunan depan-belakang (kiri-kanan pada proyeksi samping parade)
  const wavePhase = t * 4.6 + phase;
  const swingAngle = Math.sin(wavePhase) * 0.48 - 0.08; // sekitar -35° ke depan .. +20° ke belakang
  const dirX = Math.sin(swingAngle);
  const dirY = -Math.cos(swingAngle);
  const tipX = anchorX + dirX * poleLen;
  const tipY = anchorY + dirY * poleLen;

  // Tiang bendera diayun depan-belakang
  ctx.strokeStyle = poleColor;
  ctx.lineWidth = kind === 'indonesia' ? 2.3 * u : 1.9 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  // Kain bendera mengikuti ayunan depan-belakang tiang + kibaran gelombang kain
  const clothTrail = Math.cos(wavePhase) * 5.2 * u;
  const flutter = Math.sin(t * 7.2 + phase) * 2.2 * u;
  const sideFlip = dirX < -0.18 ? 1 : -1;

  if (kind === 'triangle') {
    const baseLen = 12 * u;
    const baseAttachX = tipX - dirX * baseLen;
    const baseAttachY = tipY - dirY * baseLen;
    const flagReach = (18 + Math.abs(Math.sin(wavePhase)) * 4) * u;
    // Saat tiang mengayun ke kiri (depan), kain ikut tersibak ke belakang & sebaliknya
    const outDir = sideFlip > 0 ? 1 : 0.85;
    const flyX = tipX + outDir * flagReach + clothTrail;
    const flyY = (tipY + baseAttachY) * 0.5 + flutter;

    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(
      (tipX + flyX) * 0.5,
      tipY + flutter * 0.6,
      flyX,
      flyY
    );
    ctx.quadraticCurveTo(
      (baseAttachX + flyX) * 0.5,
      baseAttachY + flutter * 0.4,
      baseAttachX,
      baseAttachY
    );
    ctx.closePath();
    ctx.fill();
    return;
  }

  // Bendera Merah Putih Indonesia dikibarkan ke depan-belakang
  const fh = 15.5 * u;
  const fw = 24 * u;
  const baseAttachX = tipX - dirX * fh;
  const baseAttachY = tipY - dirY * fh;
  const midAttachX = (tipX + baseAttachX) * 0.5;
  const midAttachY = (tipY + baseAttachY) * 0.5;
  const flyShiftX = fw + clothTrail * 1.15;
  const topFlyX = tipX + flyShiftX;
  const topFlyY = tipY + flutter;
  const midFlyX = midAttachX + flyShiftX * 0.98;
  const midFlyY = midAttachY + flutter;
  const botFlyX = baseAttachX + flyShiftX;
  const botFlyY = baseAttachY + flutter;
  const curveDrop = Math.sin(wavePhase + 0.8) * 1.8 * u;

  // Setengah atas Merah
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.quadraticCurveTo((tipX + topFlyX) * 0.5, tipY - curveDrop, topFlyX, topFlyY);
  ctx.lineTo(midFlyX, midFlyY);
  ctx.quadraticCurveTo((midAttachX + midFlyX) * 0.5, midAttachY - curveDrop, midAttachX, midAttachY);
  ctx.closePath();
  ctx.fill();

  // Setengah bawah Putih
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(midAttachX, midAttachY);
  ctx.quadraticCurveTo((midAttachX + midFlyX) * 0.5, midAttachY - curveDrop, midFlyX, midFlyY);
  ctx.lineTo(botFlyX, botFlyY);
  ctx.quadraticCurveTo((baseAttachX + botFlyX) * 0.5, baseAttachY - curveDrop, baseAttachX, baseAttachY);
  ctx.closePath();
  ctx.fill();

  // Outline tipis agar putihnya tetap jelas baik siang maupun malam
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.15 * u;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.quadraticCurveTo((tipX + topFlyX) * 0.5, tipY - curveDrop, topFlyX, topFlyY);
  ctx.lineTo(botFlyX, botFlyY);
  ctx.quadraticCurveTo((baseAttachX + botFlyX) * 0.5, baseAttachY - curveDrop, baseAttachX, baseAttachY);
  ctx.closePath();
  ctx.stroke();
}

/**
 * Menggambar peserta campuran penonton & demonstran berbendera yang semuanya berjoget seirama
 * dengan tempo Sound Horeg, namun memiliki variasi gerakan acak tiap individu.
 */
function drawDancingCrowdMember(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  u: number,
  t: number,
  index: number,
  layer: 'back' | 'front',
  sil: string,
  altColor: string
): void {
  const h = crowdHash(index, layer === 'back' ? 11 : 29);
  const style = h % 6;
  const dir = ((h >> 3) % 2 === 0 ? 1 : -1);
  const phaseJitter = (((h >> 4) % 5) - 2) * 0.14;
  const bounceAmp = 0.85 + ((h >> 7) % 4) * 0.15;
  const hScale = layer === 'back' ? 0.88 + (h % 3) * 0.05 : 0.92 + (h % 3) * 0.06;

  // Tempo dasar seirama dengan penari wanita Sound Horeg (4.6 rad/s)
  const rhythm = t * 4.6 + phaseJitter;
  const groove = Math.sin(rhythm) * dir;
  const counterGroove = Math.cos(rhythm * 2 + phaseJitter);
  const hop = Math.abs(Math.sin(rhythm)) * (2.4 + (style === 3 ? 1.1 : 0)) * bounceAmp * u;

  const hipShift =
    style === 1 || style === 2
      ? groove * 2.4 * u
      : style === 5
        ? groove * 1.8 * u
        : groove * 1.1 * u;
  const shoulderTilt = (style === 2 || style === 1 ? groove * 1.6 : counterGroove * 0.8) * u;
  const base = groundY - hop - (layer === 'back' ? 2 * u : 0);
  const px = cx + hipShift * 0.55;

  const fill =
    layer === 'back'
      ? altColor
      : index % 4 === 2
        ? altColor
        : sil;

  ctx.fillStyle = fill;

  // Kaki bergoyang / langkah joget seirama
  const stepSpread = Math.sin(rhythm) * 1.8 * u * dir;
  ctx.fillRect(px - 3.5 * u + stepSpread * 0.35, base - 10.5 * u * hScale, 2.7 * u, 10.5 * u * hScale);
  ctx.fillRect(px + 0.8 * u - stepSpread * 0.35, base - 10.5 * u * hScale, 2.7 * u, 10.5 * u * hScale);

  // Badan & kepala berjoget
  ctx.beginPath();
  ctx.roundRect(
    px - 4.7 * u,
    base - 22 * u * hScale + shoulderTilt * 0.35,
    9.4 * u,
    12.4 * u * hScale,
    2.6 * u
  );
  ctx.arc(px + hipShift * 0.2, base - 25.6 * u * hScale + shoulderTilt * 0.4, 3.6 * u, 0, Math.PI * 2);
  ctx.fill();

  // Variasi aksesoris kasual: topi baseball / hijab / ikat kepala demo
  const hatKind = (h >> 9) % 5;
  if (hatKind === 0) {
    ctx.fillRect(px - 6.8 * u + hipShift * 0.2, base - 28.4 * u * hScale, 6.4 * u, 1.8 * u);
  } else if (hatKind === 2) {
    ctx.beginPath();
    ctx.arc(px + hipShift * 0.2, base - 25 * u * hScale, 4.4 * u, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();
  } else if (hatKind === 4) {
    // Ikat kepala demonstrasi berwarna merah / kuning
    ctx.fillStyle = index % 2 === 0 ? '#EF4444' : '#FACC15';
    ctx.fillRect(px - 3.7 * u + hipShift * 0.2, base - 27.6 * u * hScale, 7.4 * u, 1.6 * u);
  }

  // Lengan berjoget dengan variasi acak per orang + membawa bendera/papan/ponsel
  const isFlagHolder = (h >> 2) % 3 === 0; // ~33% memegang bendera demonstrasi
  const isPlacardHolder = !isFlagHolder && (h >> 5) % 6 === 0;
  const armBaseY = base - 20 * u * hScale;

  ctx.strokeStyle = fill;
  ctx.lineWidth = 2.1 * u;
  ctx.lineCap = 'round';

  if (isFlagHolder) {
    // Satu tangan menggenggam & mengibarkan tiang bendera ke depan-belakang, tangan lain berjoget
    const handX = px - 5.2 * u + groove * 1.4 * u;
    const handY = armBaseY - 7.5 * u + Math.abs(groove) * 1.2 * u;
    ctx.beginPath();
    ctx.moveTo(px - 3.6 * u, armBaseY);
    ctx.lineTo(handX, handY);
    ctx.moveTo(px + 3.8 * u, armBaseY);
    ctx.lineTo(px + 7.2 * u, armBaseY - 3 * u - groove * 3.8 * u);
    ctx.stroke();

    const isIndoFlag = (h >> 11) % 4 === 0;
    const poleLen = isIndoFlag ? (44 + (h % 3) * 5) * u : (32 + (h % 3) * 6) * u;
    const flagColor = MIXED_FLAG_COLORS[(index + (layer === 'back' ? 3 : 0)) % MIXED_FLAG_COLORS.length];
    drawForwardBackWavingFlag(
      ctx,
      handX,
      handY + 3 * u,
      u,
      t,
      phaseJitter + index * 0.65,
      poleLen,
      isIndoFlag ? 'indonesia' : 'triangle',
      flagColor,
      layer === 'back' ? altColor : sil
    );
    return;
  }

  if (isPlacardHolder) {
    // Mengangkat papan/poster demonstrasi sambil bergoyang mengikuti beat
    const waveY = groove * 2.2 * u;
    const swayX = groove * 1.6 * u;
    ctx.beginPath();
    ctx.moveTo(px - 3.5 * u, armBaseY);
    ctx.lineTo(px - 2 * u + swayX, armBaseY - 8 * u + waveY);
    ctx.moveTo(px + 3.8 * u, armBaseY);
    ctx.lineTo(px + 6.8 * u, armBaseY + 2 * u - groove * 3 * u);
    ctx.stroke();

    ctx.fillStyle = index % 2 === 0 ? '#FACC15' : '#38BDF8';
    ctx.fillRect(px - 10 * u + swayX, armBaseY - 17 * u + waveY, 17 * u, 7.8 * u);
    ctx.fillStyle = fill;
    ctx.fillRect(px - 2.2 * u + swayX, armBaseY - 9.2 * u + waveY, 2 * u, 7 * u);
    return;
  }

  // Variasi gerakan joget acak tanpa bendera
  ctx.beginPath();
  if (style === 0) {
    // Kedua tangan di atas mengayun kompak seirama
    const swing = groove * 4.2 * u;
    ctx.moveTo(px - 3.8 * u, armBaseY);
    ctx.lineTo(px - 6.8 * u, armBaseY - 5 * u);
    ctx.lineTo(px - 7.8 * u + swing * 0.4, armBaseY - 10 * u + swing);
    ctx.moveTo(px + 3.8 * u, armBaseY);
    ctx.lineTo(px + 6.8 * u, armBaseY - 5 * u);
    ctx.lineTo(px + 7.8 * u + swing * 0.4, armBaseY - 10 * u - swing);
  } else if (style === 1) {
    // Joget disko bergantian kiri-kanan
    const wL = groove * 5 * u;
    ctx.moveTo(px - 3.8 * u, armBaseY);
    ctx.lineTo(px - 8.5 * u, armBaseY - 4 * u + wL);
    ctx.moveTo(px + 3.8 * u, armBaseY);
    ctx.lineTo(px + 8.5 * u, armBaseY - 4 * u - wL);
  } else if (style === 2) {
    // Goyangan bahu & siku melebar (gaya pargoy)
    const elbowOut = Math.sin(rhythm) * 2.6 * u;
    ctx.moveTo(px - 3.8 * u, armBaseY);
    ctx.lineTo(px - 8.2 * u - elbowOut, armBaseY + 1 * u);
    ctx.lineTo(px - 5.2 * u, armBaseY - 5 * u);
    ctx.moveTo(px + 3.8 * u, armBaseY);
    ctx.lineTo(px + 8.2 * u + elbowOut, armBaseY + 1 * u);
    ctx.lineTo(px + 5.2 * u, armBaseY - 5 * u);
  } else if (style === 4) {
    // Penonton merekam dengan ponsel sambil ikut bergoyang
    const bobPhone = groove * 1.8 * u;
    ctx.moveTo(px - 3.5 * u, armBaseY);
    ctx.lineTo(px - 6.5 * u, armBaseY - 8.5 * u + bobPhone);
    ctx.moveTo(px + 3.8 * u, armBaseY);
    ctx.lineTo(px + 7.2 * u, armBaseY - 3 * u - groove * 3 * u);
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(px - 8 * u, armBaseY - 11.8 * u + bobPhone, 2.8 * u, 3.8 * u);
    return;
  } else {
    // Satu tangan mengepal naik turun, satu di pinggang/samping
    ctx.moveTo(px - 3.8 * u, armBaseY);
    ctx.lineTo(px - 6.5 * u, armBaseY - 9 * u + groove * 3.5 * u);
    ctx.moveTo(px + 3.8 * u, armBaseY);
    ctx.lineTo(px + 6.5 * u, armBaseY + 3 * u - groove * 1.5 * u);
  }
  ctx.stroke();
}

function drawSoundHoregScene(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  u: number,
  t: number,
  sky: SkyPalette
): void {
  const sil = sky.paradeSilhouette;
  const detailColor = getContrastDetailColor(sil);
  const bright = isBrightSilhouette(sil);
  const bassBeat = Math.pow(Math.abs(Math.sin(t * 4.6)), 3);
  const truckBounce = bassBeat * 1.8 * u;

  // 1. Sorotan lampu panggung warna-warni menyebar ke atas langit
  const truckX = x + 16 * u;
  const rigCenterX = truckX + 76 * u;
  const rigTopY = groundY - 60 * u - truckBounce;
  const beamColors = [
    '56, 189, 248',
    '244, 63, 94',
    '250, 204, 21',
    '74, 222, 128',
    '192, 132, 252',
    '251, 146, 60',
  ];
  const beamAlpha = 0.2 + sky.floodlightAlpha * 0.25;

  ctx.save();
  for (let b = 0; b < beamColors.length; b++) {
    const baseAngle = -Math.PI * 0.8 + (b / (beamColors.length - 1)) * Math.PI * 0.6;
    const sweep = Math.sin(t * 1.7 + b * 1.1) * 0.14;
    const ang = baseAngle + sweep;
    const len = 148 * u;
    const spread = 0.14;
    const bx = rigCenterX + (b - 2.5) * 9 * u;

    const grad = ctx.createLinearGradient(
      bx,
      rigTopY,
      bx + Math.cos(ang) * len,
      rigTopY + Math.sin(ang) * len
    );
    grad.addColorStop(0, `rgba(${beamColors[b]}, ${(beamAlpha * 1.45).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${beamColors[b]}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx, rigTopY);
    ctx.lineTo(bx + Math.cos(ang - spread) * len, rigTopY + Math.sin(ang - spread) * len);
    ctx.lineTo(bx + Math.cos(ang + spread) * len, rigTopY + Math.sin(ang + spread) * len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 2. Truk Sound Horeg khas Malang + Tumpukan Sound System Raksasa
  ctx.fillStyle = sil;
  ctx.beginPath();
  ctx.roundRect(truckX, groundY - 27 * u - truckBounce, 29 * u, 22 * u, [6 * u, 3 * u, 2 * u, 2 * u]);
  ctx.fillRect(truckX + 28 * u, groundY - 12.5 * u - truckBounce, 96 * u, 7.5 * u);
  ctx.fill();

  // Kaca kabin truk sound horeg
  ctx.fillStyle = bright ? detailColor : sky.cityWindow;
  ctx.globalAlpha = bright ? 0.55 : 0.78;
  ctx.fillRect(truckX + 3 * u, groundY - 23.5 * u - truckBounce, 13 * u, 8 * u);
  ctx.globalAlpha = 1;

  ctx.fillStyle = sil;
  ctx.beginPath();
  ctx.roundRect(truckX + 31 * u, groundY - 47 * u - truckBounce, 90 * u, 35 * u, 3 * u);
  ctx.roundRect(truckX + 43 * u, groundY - 62 * u - truckBounce, 66 * u, 17 * u, 3 * u);
  ctx.fill();

  // Subwoofer berdenyut mengikuti bass
  const subCols = [45, 64, 83, 102];
  for (let idx = 0; idx < subCols.length; idx++) {
    const sx = truckX + subCols[idx] * u;
    const sy = groundY - 30 * u - truckBounce;
    const sr = (6.4 + bassBeat * 1.1) * u;
    ctx.fillStyle = detailColor;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let idx = 0; idx < 4; idx++) {
    const lx = truckX + (50 + idx * 17) * u;
    ctx.fillStyle = ['#38BDF8', '#F43F5E', '#FACC15', '#4ADE80'][idx];
    ctx.beginPath();
    ctx.arc(lx, groundY - 62 * u - truckBounce, 3.2 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWheelWithHub(ctx, truckX + 14 * u, groundY - 4.8 * u, 5.2 * u, sil, detailColor);
  drawWheelWithHub(ctx, truckX + 88 * u, groundY - 4.8 * u, 5.2 * u, sil, detailColor);
  drawWheelWithHub(ctx, truckX + 106 * u, groundY - 4.8 * u, 5.2 * u, sil, detailColor);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(truckX - 1 * u, groundY - 13.5 * u - truckBounce, 3 * u, 4 * u);

  if (bassBeat > 0.45) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = 1.8 * u;
    ctx.beginPath();
    ctx.arc(truckX + 76 * u, groundY - 39 * u, (34 + bassBeat * 7) * u, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // 3. Barisan 11 Penari Wanita Diperbanyak dalam 2 saf rapat (belakang 5, depan 6)
  const backDancerStart = x + 168 * u;
  for (let d = 0; d < 5; d++) {
    drawFemaleSoundHoregDancer(ctx, backDancerStart + d * 38 * u, groundY - 3 * u, u * 0.94, t, d + 1, sil);
  }
  const frontDancerStart = x + 150 * u;
  for (let d = 0; d < 6; d++) {
    drawFemaleSoundHoregDancer(ctx, frontDancerStart + d * 38 * u, groundY, u, t, d, sil);
  }

  // 4. Rombongan Campuran Penonton & Demonstrasi Berbendera Berjoget Seirama dengan Variasi Gerakan Acak
  const altColor = bright ? '#CBD5E1' : sky.cityFront;
  const crowdStart = x + 378 * u;
  const backCount = 20;
  for (let c = 0; c < backCount; c++) {
    drawDancingCrowdMember(
      ctx,
      crowdStart + c * 18.2 * u,
      groundY,
      u,
      t,
      c,
      'back',
      sil,
      altColor
    );
  }
  const frontCount = 20;
  for (let c = 0; c < frontCount; c++) {
    drawDancingCrowdMember(
      ctx,
      crowdStart + 9 * u + c * 18.2 * u,
      groundY,
      u,
      t,
      c,
      'front',
      sil,
      altColor
    );
  }
}

export type ParadeHitTargetKind = 'truck' | 'dancer' | 'crowd';

export interface ParadeHitTestResult {
  kind: ParadeHitTargetKind;
  label: string;
  hitLocalUnits: number;
  anchorLocalUnits: number;
  invariantWorldUnits: number;
  hitScreenX: number;
}

/**
 * Menguji bagian mana dari rombongan Sound Horeg (truk, penari, atau massa demonstran)
 * yang terkena lemparan bola pada koordinat layar X, lalu mengembalikan jangkar pelacakan kontinu.
 */
export function hitTestSoundHoregConvoy(
  screenX: number,
  viewportW: number,
  elapsedSec: number,
  unit: number,
  cameraParallaxX = 0
): ParadeHitTestResult {
  const safeUnit = Math.max(0.1, unit);
  const placements = computeConvoyPlacements(viewportW, elapsedSec, safeUnit, cameraParallaxX);
  const clampedX = Math.max(0, Math.min(viewportW, screenX));

  let matched = placements.find((p) => clampedX >= p.x && clampedX <= p.x + p.width);
  if (!matched && placements.length > 0) {
    matched = placements.reduce((best, cur) => {
      const bestDist = Math.abs(best.x + best.width * 0.5 - clampedX);
      const curDist = Math.abs(cur.x + cur.width * 0.5 - clampedX);
      return curDist < bestDist ? cur : best;
    });
  }

  const segWidthUnits = URBAN_SCENES[0].widthUnits;
  const fallbackX = 0;
  const basePx = matched ? matched.x : fallbackX;
  const rawLocalUnits = (clampedX - basePx) / safeUnit;
  const hitLocalUnits = Math.max(8, Math.min(segWidthUnits - 8, rawLocalUnits));

  let kind: ParadeHitTargetKind = 'crowd';
  let label = 'Rombongan Penonton & Demonstran';
  let anchorLocalUnits = hitLocalUnits;

  if (hitLocalUnits < 144) {
    kind = 'truck';
    label = 'Truk Sound Horeg';
    anchorLocalUnits = 84;
  } else if (hitLocalUnits < 372) {
    kind = 'dancer';
    label = 'Penari Sound Horeg';
    anchorLocalUnits = Math.max(175, Math.min(340, hitLocalUnits));
  } else {
    kind = 'crowd';
    label = 'Massa & Demonstran Berbendera';
    anchorLocalUnits = Math.max(410, Math.min(715, hitLocalUnits));
  }

  const scrollPx = elapsedSec * CONVOY_SCROLL_SPEED_UNITS_PER_SEC * safeUnit + cameraParallaxX;
  const hitScreenX = basePx + anchorLocalUnits * safeUnit;
  const invariantWorldUnits = (hitScreenX + scrollPx) / safeUnit;

  return {
    kind,
    label,
    hitLocalUnits,
    anchorLocalUnits,
    invariantWorldUnits,
    hitScreenX,
  };
}

/**
 * Menghitung posisi X layar terbaru dari titik rombongan yang terkena bola agar kamera close-up
 * mengikuti pergerakan pawai secara mulus selama 4 detik.
 */
export function computeHitTargetScreenX(
  invariantWorldUnits: number,
  elapsedSec: number,
  unit: number,
  cameraParallaxX = 0
): number {
  const scrollPx = elapsedSec * CONVOY_SCROLL_SPEED_UNITS_PER_SEC * unit + cameraParallaxX;
  return invariantWorldUnits * unit - scrollPx;
}

/**
 * Menggambar bola sepak cerah menghantam rombongan Sound Horeg pada tampilan close-up
 * beserta efek pantulan & letupan komik ringan.
 */
export function drawParadeBallHitReaction(
  ctx: CanvasRenderingContext2D,
  targetX: number,
  groundY: number,
  u: number,
  cutawayAgeSec: number,
  hitKind: ParadeHitTargetKind
): void {
  const impactTime = 0.22;
  const impactY =
    hitKind === 'truck'
      ? groundY - 36 * u
      : hitKind === 'dancer'
        ? groundY - 26 * u
        : groundY - 24 * u;
  const restGroundY = groundY - 7.5 * u;

  // Bola meluncur masuk lalu memantul jatuh ke jalan dan tetap terlihat di dekat rombongan selama close-up 4 detik
  if (cutawayAgeSec <= 4.35) {
    let bx = targetX;
    let by = impactY;
    let br = 8.4 * u;
    let rot = cutawayAgeSec * 9.5;
    let alpha = 1;

    if (cutawayAgeSec < impactTime) {
      const p = Math.max(0, cutawayAgeSec / impactTime);
      const ease = 1 - Math.pow(1 - p, 2);
      bx = targetX - (1 - ease) * 56 * u;
      by = impactY - (1 - ease) * 38 * u;
      br = (11.5 - 3.1 * ease) * u;
    } else {
      const bt = cutawayAgeSec - impactTime;
      const vx = hitKind === 'truck' ? -52 : 54;
      const g = 240;
      const vy0 = -95; // ke atas negatif di kanvas 2D
      const rawY = impactY + (vy0 * bt + 0.5 * g * bt * bt) * u;

      if (rawY <= restGroundY) {
        by = rawY;
        bx = targetX + bt * vx * u;
        rot += bt * 12;
      } else {
        // Setelah menyentuh aspal, lakukan pantulan kecil lalu menggelinding melambat
        const tDrop =
          (-vy0 + Math.sqrt(vy0 * vy0 + (2 * g * Math.max(0, restGroundY - impactY)) / u)) / g;
        const sinceBounce = Math.max(0, bt - tDrop);
        if (sinceBounce < 0.42) {
          by = restGroundY - Math.max(0, 96 * sinceBounce - 230 * sinceBounce * sinceBounce) * u;
          rot += bt * 10;
        } else {
          by = restGroundY;
          rot += (tDrop + 0.42) * 10 + Math.min(0.6, sinceBounce - 0.42) * 2.2;
        }
        const rollDist = Math.min(1.05, tDrop + Math.min(0.95, sinceBounce) * 0.45);
        bx = targetX + rollDist * vx * u;
      }
      alpha = cutawayAgeSec > 3.95 ? Math.max(0, 1 - (cutawayAgeSec - 3.95) / 0.4) : 1;
    }

    if (alpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = alpha;

      // Bayangan kontak bola di aspal saat memantul/menggelinding
      const heightRatio = Math.max(0, Math.min(1, (restGroundY - by) / (44 * u)));
      const shadowScale = 1 - heightRatio * 0.52;
      ctx.fillStyle = `rgba(15, 23, 42, ${(0.32 * shadowScale).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(
        bx,
        restGroundY + br * 0.92,
        br * 0.95 * shadowScale,
        br * 0.26 * shadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Bola sepak truncated icosahedron asli (12 segilima hitam + segienam putih), selalu cerah tanpa filter malam/sore
      const spinDirection = hitKind === 'truck' ? -1 : 1;
      drawFlatSoccerBall2D(ctx, bx, by, br, {
        yaw: rot * spinDirection * 1.15,
        pitch: 0.38 + Math.sin(rot * 0.42) * 0.32,
        roll: rot * spinDirection * 0.72,
        outlineWidth: Math.max(1.3, 1.55 * u),
        seamWidth: Math.max(0.65, 0.78 * u),
      });
      ctx.restore();
    }
  }

  // Efek benturan komik (cincin kejut + percikan bintang + label komik) saat bola mengenai target
  const afterImpact = cutawayAgeSec - impactTime;
  if (afterImpact >= 0 && afterImpact <= 0.95) {
    const p = afterImpact / 0.95;
    const ringAlpha = Math.max(0, 1 - p);

    ctx.save();
    ctx.globalAlpha = ringAlpha;
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.6 * u;
    ctx.beginPath();
    ctx.arc(targetX, impactY, (10 + p * 34) * u, 0, Math.PI * 2);
    ctx.stroke();

    // Bintang/percikan komik menyebar
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.35;
      const dist = (10 + p * 32) * u;
      ctx.fillStyle = i % 2 === 0 ? '#FB7185' : '#FEF08A';
      ctx.beginPath();
      ctx.arc(
        targetX + Math.cos(ang) * dist,
        impactY + Math.sin(ang) * dist,
        (1 - p) * 4.2 * u,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Label pop komik singkat ("BLOK!" / "BRUK!")
    if (p < 0.72) {
      const popScale = Math.min(1, p / 0.14) * (1 - p * 0.2);
      ctx.translate(targetX + 8 * u, impactY - (18 + p * 14) * u);
      ctx.scale(popScale, popScale);
      ctx.font = `900 ${Math.round(13 * u)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.2 * u;
      ctx.strokeStyle = '#0F172A';
      const word = hitKind === 'truck' ? 'DUG!' : 'DUK!';
      ctx.strokeText(word, 0, 0);
      ctx.fillStyle = '#FACC15';
      ctx.fillText(word, 0, 0);
    }
    ctx.restore();
  }
}

/**
 * Menggambar konvoi parade Sound Horeg yang terus bersambung tanpa jeda di depan siluet gedung.
 */
export function drawUrbanConvoy(
  ctx: CanvasRenderingContext2D,
  w: number,
  streetY: number,
  unit: number,
  elapsedSec: number,
  px: number,
  sky: SkyPalette,
  marginUnits = 90
): void {
  const placements = computeConvoyPlacements(w, elapsedSec, unit, px * 28, marginUnits);
  const groundY = streetY - 2;

  for (const p of placements) {
    drawSoundHoregScene(ctx, p.x, groundY, unit, elapsedSec, sky);
  }
}
