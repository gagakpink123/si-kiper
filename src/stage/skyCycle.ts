export type DayTimePhase = 'day' | 'evening' | 'night' | 'morning';

export interface SkyPalette {
  phase: DayTimePhase;
  phaseLabel: string;
  cycleT: number;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  hillBack: string;
  hillFront: string;
  treeTint: string;
  treeHighlight: string;
  cloudTint: string;
  cloudShade: string;
  sunAlpha: number;
  sunXNorm: number;
  sunYNorm: number;
  sunColor: string;
  sunGlowColor: string;
  moonAlpha: number;
  moonXNorm: number;
  moonYNorm: number;
  starAlpha: number;
  floodlightAlpha: number;
  light3dColor: string;
  light3dIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  cityBack: string;
  cityFront: string;
  cityWindow: string;
  cityWindowAlpha: number;
  roadColor: string;
  paradeSilhouette: string;
}

export const SKY_CYCLE_DURATION_SEC = 84;

interface SkyKeyframe {
  phase: DayTimePhase;
  phaseLabel: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  hillBack: string;
  hillFront: string;
  treeTint: string;
  treeHighlight: string;
  cloudTint: string;
  cloudShade: string;
  sunAlpha: number;
  sunColor: string;
  sunGlowColor: string;
  moonAlpha: number;
  starAlpha: number;
  floodlightAlpha: number;
  light3dColor: string;
  light3dIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  cityBack: string;
  cityFront: string;
  cityWindow: string;
  cityWindowAlpha: number;
  roadColor: string;
  paradeSilhouette: string;
}

const KEYFRAMES: SkyKeyframe[] = [
  // 0: Siang (Day)
  {
    phase: 'day',
    phaseLabel: 'Siang',
    skyTop: '#38BDF8',
    skyMid: '#BAE6FD',
    skyHorizon: '#FEF9C3',
    hillBack: '#6EE7B7',
    hillFront: '#86EFAC',
    treeTint: '#22C55E',
    treeHighlight: '#4ADE80',
    cloudTint: '#FFFFFF',
    cloudShade: '#E0F2FE',
    sunAlpha: 1,
    sunColor: '#FDE047',
    sunGlowColor: 'rgba(253, 224, 71, 0.32)',
    moonAlpha: 0,
    starAlpha: 0,
    floodlightAlpha: 0,
    light3dColor: '#FFFBEB',
    light3dIntensity: 1.38,
    hemiSkyColor: '#E0F2FE',
    hemiGroundColor: '#22C55E',
    hemiIntensity: 1.15,
    cityBack: '#7A9EC4',
    cityFront: '#475D7A',
    cityWindow: '#E0F2FE',
    cityWindowAlpha: 0.32,
    roadColor: '#334155',
    paradeSilhouette: '#FFFFFF',
  },
  // 1: Sore / Senja (Evening Sunset)
  {
    phase: 'evening',
    phaseLabel: 'Sore',
    skyTop: '#6D28D9',
    skyMid: '#FB7185',
    skyHorizon: '#FDBA74',
    hillBack: '#34D399',
    hillFront: '#4ADE80',
    treeTint: '#15803D',
    treeHighlight: '#22C55E',
    cloudTint: '#FFE4E6',
    cloudShade: '#FDBA74',
    sunAlpha: 0.95,
    sunColor: '#FB923C',
    sunGlowColor: 'rgba(251, 146, 60, 0.38)',
    moonAlpha: 0.25,
    starAlpha: 0.28,
    floodlightAlpha: 0.45,
    light3dColor: '#FED7AA',
    light3dIntensity: 1.25,
    hemiSkyColor: '#FDBA74',
    hemiGroundColor: '#166534',
    hemiIntensity: 1.05,
    cityBack: '#9D4EDD',
    cityFront: '#4C1D95',
    cityWindow: '#FDE047',
    cityWindowAlpha: 0.72,
    roadColor: '#312E81',
    paradeSilhouette: '#1E1B4B',
  },
  // 2: Malam (Night)
  {
    phase: 'night',
    phaseLabel: 'Malam',
    skyTop: '#0B1120',
    skyMid: '#1E1B4B',
    skyHorizon: '#312E81',
    hillBack: '#064E3B',
    hillFront: '#065F46',
    treeTint: '#064E3B',
    treeHighlight: '#047857',
    cloudTint: '#CBD5E1',
    cloudShade: '#64748B',
    sunAlpha: 0,
    sunColor: '#FDE047',
    sunGlowColor: 'rgba(253, 224, 71, 0.15)',
    moonAlpha: 1,
    starAlpha: 1,
    floodlightAlpha: 1,
    light3dColor: '#E0E7FF',
    light3dIntensity: 1.22,
    hemiSkyColor: '#93C5FD',
    hemiGroundColor: '#065F46',
    hemiIntensity: 0.95,
    cityBack: '#1E1B4B',
    cityFront: '#1E293B',
    cityWindow: '#FACC15',
    cityWindowAlpha: 0.92,
    roadColor: '#0F172A',
    paradeSilhouette: '#000000',
  },
  // 3: Pagi (Morning Dawn)
  {
    phase: 'morning',
    phaseLabel: 'Pagi',
    skyTop: '#60A5FA',
    skyMid: '#A5F3FC',
    skyHorizon: '#FDE68A',
    hillBack: '#6EE7B7',
    hillFront: '#86EFAC',
    treeTint: '#16A34A',
    treeHighlight: '#4ADE80',
    cloudTint: '#FFFBEB',
    cloudShade: '#FED7AA',
    sunAlpha: 0.92,
    sunColor: '#FCD34D',
    sunGlowColor: 'rgba(252, 211, 77, 0.34)',
    moonAlpha: 0,
    starAlpha: 0.1,
    floodlightAlpha: 0.15,
    light3dColor: '#FEF3C7',
    light3dIntensity: 1.32,
    hemiSkyColor: '#BAE6FD',
    hemiGroundColor: '#22C55E',
    hemiIntensity: 1.12,
    cityBack: '#7DA2C8',
    cityFront: '#4B637E',
    cityWindow: '#FEF08A',
    cityWindowAlpha: 0.48,
    roadColor: '#334155',
    paradeSilhouette: '#F8FAFC',
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function lerpHexColor(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  const r = Math.round(lerp(r1, r2, t));
  const g = Math.round(lerp(g1, g2, t));
  const b = Math.round(lerp(b1, b2, t));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * Mengevaluasi palet langit & pencahayaan 3D secara halus dari Siang -> Sore -> Malam -> Pagi.
 */
export function evaluateSkyCycle(
  elapsedSeconds: number,
  cycleDurationSec = SKY_CYCLE_DURATION_SEC
): SkyPalette {
  const norm = (((elapsedSeconds / Math.max(4, cycleDurationSec)) % 1) + 1) % 1;
  const scaled = norm * KEYFRAMES.length;
  const idxA = Math.floor(scaled) % KEYFRAMES.length;
  const idxB = (idxA + 1) % KEYFRAMES.length;
  const localT = scaled - Math.floor(scaled);
  // Smooth cosine easing supaya perubahan antar waktu sangat mulus
  const smoothT = 0.5 - 0.5 * Math.cos(localT * Math.PI);

  const a = KEYFRAMES[idxA];
  const b = KEYFRAMES[idxB];

  // Gerak busur Matahari (aktif pada Pagi -> Siang -> Sore) & Bulan (Sore -> Malam -> Pagi)
  const sunAngle = (norm - 0.75) * Math.PI * 1.45;
  const sunXNorm = 0.52 + Math.sin(norm * Math.PI * 2) * 0.34;
  const sunYNorm = 0.24 - Math.cos(sunAngle) * 0.14;

  const moonXNorm = 0.22 + ((norm + 0.5) % 1) * 0.56;
  const moonYNorm = 0.14 + Math.abs(Math.sin(norm * Math.PI * 2)) * 0.08;

  const active = localT < 0.5 ? a : b;

  return {
    phase: active.phase,
    phaseLabel: active.phaseLabel,
    cycleT: norm,
    skyTop: lerpHexColor(a.skyTop, b.skyTop, smoothT),
    skyMid: lerpHexColor(a.skyMid, b.skyMid, smoothT),
    skyHorizon: lerpHexColor(a.skyHorizon, b.skyHorizon, smoothT),
    hillBack: lerpHexColor(a.hillBack, b.hillBack, smoothT),
    hillFront: lerpHexColor(a.hillFront, b.hillFront, smoothT),
    treeTint: lerpHexColor(a.treeTint, b.treeTint, smoothT),
    treeHighlight: lerpHexColor(a.treeHighlight, b.treeHighlight, smoothT),
    cloudTint: lerpHexColor(a.cloudTint, b.cloudTint, smoothT),
    cloudShade: lerpHexColor(a.cloudShade, b.cloudShade, smoothT),
    sunAlpha: lerp(a.sunAlpha, b.sunAlpha, smoothT),
    sunXNorm,
    sunYNorm,
    sunColor: lerpHexColor(a.sunColor, b.sunColor, smoothT),
    sunGlowColor: localT < 0.5 ? a.sunGlowColor : b.sunGlowColor,
    moonAlpha: lerp(a.moonAlpha, b.moonAlpha, smoothT),
    moonXNorm,
    moonYNorm,
    starAlpha: lerp(a.starAlpha, b.starAlpha, smoothT),
    floodlightAlpha: lerp(a.floodlightAlpha, b.floodlightAlpha, smoothT),
    light3dColor: lerpHexColor(a.light3dColor, b.light3dColor, smoothT),
    light3dIntensity: lerp(a.light3dIntensity, b.light3dIntensity, smoothT),
    hemiSkyColor: lerpHexColor(a.hemiSkyColor, b.hemiSkyColor, smoothT),
    hemiGroundColor: lerpHexColor(a.hemiGroundColor, b.hemiGroundColor, smoothT),
    hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, smoothT),
    cityBack: lerpHexColor(a.cityBack, b.cityBack, smoothT),
    cityFront: lerpHexColor(a.cityFront, b.cityFront, smoothT),
    cityWindow: lerpHexColor(a.cityWindow, b.cityWindow, smoothT),
    cityWindowAlpha: lerp(a.cityWindowAlpha, b.cityWindowAlpha, smoothT),
    roadColor: lerpHexColor(a.roadColor, b.roadColor, smoothT),
    paradeSilhouette: lerpHexColor(a.paradeSilhouette, b.paradeSilhouette, smoothT),
  };
}
