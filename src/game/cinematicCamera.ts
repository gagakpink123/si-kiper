import { GOAL_Z } from './ballPhysics';

export type OutcomeOrbitMode = 'win' | 'loss';

export interface KeeperOrbitCamInput {
  mode: OutcomeOrbitMode;
  keeperWorldX: number;
  keeperWorldZ: number;
  elapsedSec: number;
  isPortrait: boolean;
  isNarrowPortrait: boolean;
  orbitDirection?: -1 | 1;
  keeperOffsetY?: number;
}

export interface KeeperOrbitCamResult {
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
  azimuthRad: number;
  radius: number;
}

export interface ParadeCutawayTimelineConfig {
  startedAtMs: number;
  enterMs: number;
  holdMs: number;
  exitMs: number;
}

export interface ParadeCutawayTimelineState {
  phase: 'enter' | 'hold' | 'exit' | 'done';
  ageMs: number;
  totalMs: number;
  zoomBlend: number;
  letterboxAlpha: number;
  canvas3dOpacity: number;
  holdElapsedSec: number;
  done: boolean;
}

export const CUTAWAY_ENTER_MS = 380;
export const CUTAWAY_HOLD_MS = 4000;
export const CUTAWAY_EXIT_MS = 380;
export const CUTAWAY_TOTAL_MS = CUTAWAY_ENTER_MS + CUTAWAY_HOLD_MS + CUTAWAY_EXIT_MS;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeInOutCubic(t: number): number {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/**
 * Menghitung posisi & orientasi kamera orbit zoom-in full-shot terhadap kiper
 * saat memenangkan babak maupun kalah dengan tetap menjaga seluruh tubuh masuk ke frame.
 * Azimut dibatasi pada busur depan (±0.56 rad) agar karakter wayang 2.5D tetap terbaca utuh tanpa gepeng.
 */
export function computeKeeperOrbitFullShot(
  input: KeeperOrbitCamInput
): KeeperOrbitCamResult {
  const t = Math.max(0, input.elapsedSec);
  const dir = input.orbitDirection ?? 1;

  // Progress busur orbit halus selama ~2.6 detik pertama
  const sweepProg = clamp(t / 2.6, 0, 1);
  const smoothSweep = 0.5 - 0.5 * Math.cos(sweepProg * Math.PI);
  const startAzimuth = -0.52 * dir;
  const endAzimuth = 0.54 * dir;
  const azimuthRad = startAzimuth + (endAzimuth - startAzimuth) * smoothSweep;

  const isLoss = input.mode === 'loss';
  const focusX = clamp(input.keeperWorldX, -3.9, 3.9);
  const verticalShift = clamp((input.keeperOffsetY ?? 0) * 0.58, -0.35, 2.5);
  const focusY = (isLoss ? 1.06 : 1.28) + verticalShift;
  const focusZ = input.keeperWorldZ;

  // Radius full-shot: seluruh tubuh (ujung mahkota hingga kaki di rumput) masuk utuh ke frame
  const baseRadius = input.isNarrowPortrait
    ? isLoss
      ? 6.05
      : 6.15
    : input.isPortrait
      ? isLoss
        ? 5.45
        : 5.55
      : isLoss
        ? 4.45
        : 4.55;

  // Zoom-in ringan bertahap selama orbit berlangsung
  const radius = baseRadius - smoothSweep * 0.25;
  const fov = input.isNarrowPortrait ? 50 : input.isPortrait ? 47 : 42;

  const camX = focusX + Math.sin(azimuthRad) * radius;
  const camZ = focusZ + Math.cos(azimuthRad) * radius;
  const camY =
    focusY +
    (isLoss ? 0.54 : 0.44) +
    Math.sin(t * 1.9) * 0.08;

  return {
    camX,
    camY,
    camZ,
    lookX: focusX,
    lookY: focusY,
    lookZ: focusZ,
    fov,
    azimuthRad,
    radius,
  };
}

/**
 * Mendeteksi apakah bola yang melambung keluar gawang menuju area latar belakang
 * mengenai zona rombongan pawai Sound Horeg.
 */
export function shouldTriggerParadeHitCutaway(ball: {
  active: boolean;
  inGoalNet: boolean;
  caughtPart: unknown;
  x: number;
  y: number;
  z: number;
  vz: number;
}): boolean {
  if (!ball.active || ball.inGoalNet || ball.caughtPart !== null) return false;
  if (ball.vz >= -1.0) return false;
  if (ball.z > GOAL_Z - 2.6) return false;
  // Bola melambung melewati mistar/sisi gawang di atas rumput (bukan gelinding pelan di tanah)
  return ball.y >= 0.42;
}

/**
 * Mengevaluasi progres transisi sinematik masuk -> close-up 4 detik -> kembali ke permainan.
 */
export function evaluateCutawayTimeline(
  nowMs: number,
  cfg: ParadeCutawayTimelineConfig
): ParadeCutawayTimelineState {
  const totalMs = cfg.enterMs + cfg.holdMs + cfg.exitMs;
  const ageMs = Math.max(0, nowMs - cfg.startedAtMs);

  if (ageMs >= totalMs) {
    return {
      phase: 'done',
      ageMs,
      totalMs,
      zoomBlend: 0,
      letterboxAlpha: 0,
      canvas3dOpacity: 1,
      holdElapsedSec: cfg.holdMs / 1000,
      done: true,
    };
  }

  if (ageMs < cfg.enterMs) {
    const p = easeInOutCubic(ageMs / Math.max(1, cfg.enterMs));
    return {
      phase: 'enter',
      ageMs,
      totalMs,
      zoomBlend: p,
      letterboxAlpha: p,
      canvas3dOpacity: clamp(1 - p * 1.15, 0, 1),
      holdElapsedSec: 0,
      done: false,
    };
  }

  if (ageMs < cfg.enterMs + cfg.holdMs) {
    return {
      phase: 'hold',
      ageMs,
      totalMs,
      zoomBlend: 1,
      letterboxAlpha: 1,
      canvas3dOpacity: 0,
      holdElapsedSec: (ageMs - cfg.enterMs) / 1000,
      done: false,
    };
  }

  const exitAge = ageMs - (cfg.enterMs + cfg.holdMs);
  const pOut = easeInOutCubic(exitAge / Math.max(1, cfg.exitMs));
  return {
    phase: 'exit',
    ageMs,
    totalMs,
    zoomBlend: 1 - pOut,
    letterboxAlpha: 1 - pOut,
    canvas3dOpacity: clamp((pOut - 0.08) / 0.92, 0, 1),
    holdElapsedSec: cfg.holdMs / 1000,
    done: false,
  };
}
