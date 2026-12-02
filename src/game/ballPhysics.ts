import {
  computePivotWorldPos,
  DEFAULT_RIG_CONFIG,
  LIMB_IDS,
  type LimbId,
  type PuppetRigConfig,
} from '../puppet/rigConfig';
import type { KeeperPoseOverride, PuppetPhysicsState } from '../puppet/physics';
import type {
  CatchStyle,
  HitCapsule,
  KeeperEmotion,
  KickOutcome,
  KickParameters,
} from './types';

export const GOAL_Z = -7.0;
export const KEEPER_Z = -6.65;
export const KEEPER_SCALE = 0.58;
export const GOAL_WIDTH = 7.4;
export const GOAL_HALF_WIDTH = GOAL_WIDTH / 2;
export const GOAL_HEIGHT = 3.08;
export const GOAL_DEPTH = 2.2;
export const POST_RADIUS = 0.095;

export const BALL_START_Z = 2.4;
export const BALL_RADIUS = 0.24;
export const BALL_GRAVITY = 9.8;

/**
 * Konfigurasi rig Wayang khusus Kiper Penalti agar jangkauan gerak kiri-kanan
 * bisa menjangkau seluruh lebar gawang (7.4m).
 */
export const GOALKEEPER_RIG_CONFIG: PuppetRigConfig = {
  ...DEFAULT_RIG_CONFIG,
  stageHalfWidth: 6.5,
};

export interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  curveAccelX: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  active: boolean;
  /** Jika tertangkap, menempel ke anggota tubuh / teknik tangkapan kiper */
  caughtPart: 'body' | LimbId | null;
  catchStyle: CatchStyle | null;
  catchPinSide: -1 | 1;
  sillyTrickVariant: number;
  caughtLocalOffset: { x: number; y: number };
  hasCrossedGoalPlane: boolean;
  inGoalNet: boolean;
  isSettled: boolean;
  hitPost: boolean;
  postHitPoint: { x: number; y: number; z: number } | null;
  catchHitPoint: { x: number; y: number; z: number } | null;
  /** Intensitas getaran jaring saat gol */
  netImpactX: number;
  netImpactY: number;
  netRippleStrength: number;
}

export function createInitialBallState(): BallState {
  return {
    x: 0,
    y: BALL_RADIUS,
    z: BALL_START_Z,
    vx: 0,
    vy: 0,
    vz: 0,
    spinX: 0,
    spinY: 0,
    spinZ: 0,
    curveAccelX: 0,
    rotX: 0,
    rotY: -Math.PI / 2,
    rotZ: 0,
    active: false,
    caughtPart: null,
    catchStyle: null,
    catchPinSide: 1,
    sillyTrickVariant: 0,
    caughtLocalOffset: { x: 0, y: 0 },
    hasCrossedGoalPlane: false,
    inGoalNet: false,
    isSettled: false,
    hitPost: false,
    postHitPoint: null,
    catchHitPoint: null,
    netImpactX: 0,
    netImpactY: 1.4,
    netRippleStrength: 0,
  };
}

export function resetBallState(ball: BallState): void {
  ball.x = 0;
  ball.y = BALL_RADIUS;
  ball.z = BALL_START_Z;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spinX = 0;
  ball.spinY = 0;
  ball.spinZ = 0;
  ball.curveAccelX = 0;
  ball.rotX = 0;
  ball.rotY = -Math.PI / 2;
  ball.rotZ = 0;
  ball.active = false;
  ball.caughtPart = null;
  ball.catchStyle = null;
  ball.catchPinSide = 1;
  ball.sillyTrickVariant = 0;
  ball.caughtLocalOffset = { x: 0, y: 0 };
  ball.hasCrossedGoalPlane = false;
  ball.inGoalNet = false;
  ball.isSettled = false;
  ball.hitPost = false;
  ball.postHitPoint = null;
  ball.catchHitPoint = null;
  ball.netImpactX = 0;
  ball.netImpactY = 1.4;
  ball.netRippleStrength = 0;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Memilih gaya tangkapan bola berdasarkan bobot yang tepat:
 * - 60% dijepit kedua tangan
 * - 10% ditangkap badan
 * - 3% disundul kepala
 * - 5% dijepit kedua kaki
 * - 5% dijepit badan/tangan/kaki ke tiang gawang
 * - 3% dijepit kepala ke tiang gawang
 * - 14% trik menangkap bola konyol lainnya
 */
export function selectCatchStyle(roll: number): CatchStyle {
  const r = clamp(roll, 0, 0.999999);
  if (r < 0.6) return 'two_hands_clamp';
  if (r < 0.7) return 'body_trap';
  if (r < 0.73) return 'head_butt';
  if (r < 0.78) return 'two_legs_clamp';
  if (r < 0.83) return 'post_limb_pin';
  if (r < 0.86) return 'post_head_pin';
  return 'silly_trick';
}

/**
 * Menghasilkan pose kiper Wayang yang spesifik sesuai gaya tangkapan bola.
 */
export function computeCatchKeeperPose(
  style: CatchStyle,
  pinSide: -1 | 1,
  variant: number,
  t: number
): { targetBodyX: number | null; pose: KeeperPoseOverride } {
  const postPinX = (pinSide * (GOAL_HALF_WIDTH - 0.56)) / KEEPER_SCALE;
  switch (style) {
    case 'two_hands_clamp':
      return {
        targetBodyX: null,
        pose: {
          bodyAngle: 0,
          tanganKiri: 0.52,
          tanganKanan: -0.52,
          elbowBend: 1.98,
          shoulderYaw: 0.48,
          kakiKiri: -0.14,
          kakiKanan: 0.14,
          stiffness: 130,
        },
      };
    case 'body_trap':
      return {
        targetBodyX: null,
        pose: {
          bodyAngle: pinSide * 0.08,
          bodyYOffset: -0.12,
          tanganKiri: 0.64,
          tanganKanan: -0.64,
          elbowBend: 2.08,
          shoulderYaw: 0.52,
          kakiKiri: -0.22,
          kakiKanan: 0.22,
          stiffness: 125,
        },
      };
    case 'head_butt':
      return {
        targetBodyX: null,
        pose: {
          bodyAngle: -pinSide * 0.26,
          bodyYOffset: 0.52,
          tanganKiri: -1.15,
          tanganKanan: 1.15,
          elbowBend: 0.45,
          shoulderYaw: 0.18,
          kakiKiri: -0.25,
          kakiKanan: 0.25,
          stiffness: 130,
        },
      };
    case 'two_legs_clamp':
      return {
        targetBodyX: null,
        pose: {
          bodyAngle: 0,
          bodyYOffset: 0.18,
          tanganKiri: -0.68,
          tanganKanan: 0.68,
          elbowBend: 0.65,
          shoulderYaw: 0.22,
          kakiKiri: 0.44,
          kakiKanan: -0.44,
          stiffness: 125,
        },
      };
    case 'post_limb_pin':
      return {
        targetBodyX: postPinX,
        pose: {
          bodyAngle: -pinSide * 0.24,
          tanganKiri: pinSide < 0 ? -0.95 : 0.56,
          tanganKanan: pinSide > 0 ? 0.95 : -0.56,
          elbowBend: 1.35,
          shoulderYaw: 0.35,
          kakiKiri: -0.2,
          kakiKanan: 0.2,
          stiffness: 128,
        },
      };
    case 'post_head_pin':
      return {
        targetBodyX: (pinSide * (GOAL_HALF_WIDTH - 0.5)) / KEEPER_SCALE,
        pose: {
          bodyAngle: -pinSide * 0.38,
          bodyYOffset: 0.15,
          tanganKiri: 0.55,
          tanganKanan: -0.55,
          elbowBend: 0.85,
          shoulderYaw: 0.24,
          kakiKiri: -0.18,
          kakiKanan: 0.18,
          stiffness: 128,
        },
      };
    case 'silly_trick':
    default: {
      const v = Math.abs(variant) % 3;
      if (v === 0) {
        // Gaya Bangau Kungfu
        return {
          targetBodyX: null,
          pose: {
            bodyAngle: Math.sin(t * 8) * 0.1,
            bodyYOffset: 0.25,
            tanganKiri: -1.35,
            tanganKanan: 1.35,
            kakiKiri: -1.35,
            kakiKanan: 0.08,
            stiffness: 120,
          },
        };
      }
      if (v === 1) {
        // Gaya Silat Tepuk Kocak (tanpa membalik karakter)
        return {
          targetBodyX: null,
          pose: {
            bodyAngle: Math.sin(t * 14) * 0.24,
            bodyYOffset: 0.35 + Math.abs(Math.sin(t * 9)) * 0.2,
            tanganKiri: -1.42,
            tanganKanan: 0.72,
            kakiKiri: -0.92,
            kakiKanan: 0.65,
            stiffness: 120,
          },
        };
      }
      // Gaya Matrix Miring Ekstrem
      return {
        targetBodyX: null,
        pose: {
          bodyAngle: -pinSide * 0.82,
          bodyYOffset: -0.18,
          tanganKiri: -0.95,
          tanganKanan: 0.95,
          kakiKiri: -0.45,
          kakiKanan: 0.45,
          stiffness: 120,
        },
      };
    }
  }
}

export const CELEBRATE_VARIANT_COUNT = 15;
export const DISAPPOINTED_VARIANT_COUNT = 12;
export const SWAYING_CELEBRATE_VARIANTS: ReadonlyArray<number> = [0, 8, 9, 12];
export const FLOOR_CRYING_DISAPPOINTED_VARIANT = 2;

/**
 * Menghasilkan animasi ekspresi konyol & berlebihan secara variatif saat selebrasi kemenangan
 * maupun ekspresi kecewa menangis saat kebobolan (tanpa freeze posisi terbalik).
 */
export function computeEmotionKeeperPose(
  emotion: KeeperEmotion,
  t: number,
  variant = 0
): KeeperPoseOverride | null {
  if (emotion === 'celebrate') {
    const mode = Math.abs(variant) % CELEBRATE_VARIANT_COUNT;
    if (mode === 0) {
      // 0: Joget Kocak Ayam Kepak (goyang pinggul + kepak tangan cepat + loncat kecil)
      return {
        bodyAngle: Math.sin(t * 10.5) * 0.42,
        hopVelocity: 4.4,
        tanganKiri: -0.95 + Math.sin(t * 14) * 0.85,
        tanganKanan: 0.95 + Math.cos(t * 14) * 0.85,
        elbowBend: 0.75,
        shoulderYaw: 0.25,
        kakiKiri: -0.35 + Math.sin(t * 11) * 0.65,
        kakiKanan: 0.35 - Math.sin(t * 11) * 0.65,
        stiffness: 120,
      };
    }
    if (mode === 1) {
      // 1: Berjalan ke Depan Gagah ala Robot Patah-patah
      return {
        zOffset: Math.min(2.2, Math.max(0, t * 1.6)),
        bodyAngle: Math.sin(t * 9) * 0.22,
        tanganKiri: 0.45 + Math.sin(t * 12) * 1.15,
        tanganKanan: -0.45 + Math.cos(t * 12) * 1.15,
        elbowBend: 0.68,
        shoulderYaw: 0.22,
        kakiKiri: -0.15 + Math.sin(t * 12) * 0.68,
        kakiKanan: 0.15 - Math.sin(t * 12) * 0.68,
        stiffness: 118,
      };
    }
    if (mode === 2) {
      // 2: Salto Kembar ke Kanan lalu Salto ke Kiri
      const cycle = Math.max(0, t) % 2.0;
      const isSecondLeft = cycle >= 1.0;
      const u = isSecondLeft ? cycle - 1.0 : cycle;

      let bodyYOffset = 0;
      let xOffset = 0;
      let bodyAngle = isSecondLeft ? -Math.PI * 2 : 0;
      let tuck = 0;

      if (u < 0.14) {
        const prep = Math.sin((u / 0.14) * Math.PI);
        bodyYOffset = -0.06 * prep;
        tuck = 0.25 * prep;
      } else if (u < 0.86) {
        const airU = (u - 0.14) / 0.72;
        const arc = 4 * airU * (1 - airU);
        const flipFrac =
          airU < 0.5 ? 2 * airU * airU : 1 - Math.pow(-2 * airU + 2, 2) / 2;
        bodyYOffset = 1.68 * arc;
        tuck = Math.sin(airU * Math.PI);
        if (!isSecondLeft) {
          xOffset = Math.sin(airU * Math.PI) * 1.1;
          bodyAngle = -flipFrac * Math.PI * 2;
        } else {
          xOffset = -Math.sin(airU * Math.PI) * 1.1;
          bodyAngle = -Math.PI * 2 + flipFrac * Math.PI * 2;
        }
      } else {
        const settleU = (u - 0.86) / 0.14;
        const settle = Math.sin(settleU * Math.PI) * Math.exp(-settleU * 2.0);
        bodyYOffset = 0.08 * settle;
        bodyAngle = isSecondLeft ? 0 : -Math.PI * 2;
        tuck = 0.15 * settle;
      }

      return {
        allowUnwrappedAngle: true,
        bodyAngle,
        bodyYOffset,
        xOffset,
        tanganKiri: 0.65 - tuck * 0.2,
        tanganKanan: -0.65 + tuck * 0.2,
        elbowBend: 0.85 + tuck * 0.75,
        shoulderYaw: 0.25,
        kakiKiri: 0.12 - tuck * 0.92,
        kakiKanan: -0.12 + tuck * 0.92,
        stiffness: 132,
      };
    }
    if (mode === 3) {
      // 3: Meloncat-loncat Kanguru Riang
      return {
        hopVelocity: 7.4,
        bodyAngle: Math.sin(t * 9) * 0.28,
        tanganKiri: -1.1 + Math.sin(t * 16) * 0.55,
        tanganKanan: 1.1 - Math.sin(t * 16) * 0.55,
        elbowBend: 0.65,
        shoulderYaw: 0.2,
        kakiKiri: -0.5 + Math.cos(t * 12) * 0.42,
        kakiKanan: 0.5 - Math.cos(t * 12) * 0.42,
        stiffness: 122,
      };
    }
    if (mode === 4) {
      // 4: Melompat Tinggi Berdiri & Joget di Atas Mistar Gawang
      const walkCycle = Math.sin(t * 2.2);
      return {
        bodyYOffset: 4.34,
        xOffset: walkCycle * 2.4,
        bodyAngle: walkCycle * 0.08,
        tanganKiri: -0.92 + Math.cos(t * 4.4) * 0.25,
        tanganKanan: 0.92 - Math.cos(t * 4.4) * 0.25,
        elbowBend: 0.35,
        shoulderYaw: 0.2,
        kakiKiri: Math.sin(t * 7.5) * 0.42,
        kakiKanan: -Math.sin(t * 7.5) * 0.42,
        stiffness: 128,
      };
    }
    if (mode === 5) {
      // 5: Melompat Bergelantungan Ayun-ayun di Tiang Atas Gawang
      const swing = Math.sin(t * 3.8);
      return {
        bodyYOffset: 0.86,
        bodyAngle: swing * 0.24,
        tanganKiri: -1.48,
        tanganKanan: 1.48,
        elbowBend: 0.28,
        shoulderYaw: 0.15,
        kakiKiri: 0.32 + Math.sin(t * 5.2) * 0.42,
        kakiKanan: -0.32 - Math.sin(t * 5.2) * 0.42,
        stiffness: 130,
      };
    }
    if (mode === 6) {
      // 6: Pose Kungfu Bangau Gemetar Kocak (1 kaki terangkat tinggi + sayap mengembang)
      return {
        bodyAngle: Math.sin(t * 18) * 0.14,
        bodyYOffset: 0.28 + Math.abs(Math.sin(t * 8)) * 0.14,
        tanganKiri: -1.42 + Math.sin(t * 15) * 0.2,
        tanganKanan: 1.42 - Math.sin(t * 15) * 0.2,
        elbowBend: 0.25,
        shoulderYaw: 0.2,
        kakiKiri: -1.48,
        kakiKanan: 0.14 + Math.sin(t * 12) * 0.12,
        stiffness: 128,
      };
    }
    if (mode === 7) {
      // 7: Tiduran Santai di Rumput Sambil Tepuk Kaki-Tangan
      return {
        bodyAngle: Math.PI / 2,
        bodyYOffset: -1.32,
        xOffset: Math.sin(t * 4.5) * 0.45,
        tanganKiri: -0.85 + Math.sin(t * 16) * 0.65,
        tanganKanan: -1.25 + Math.cos(t * 16) * 0.45,
        elbowBend: 0.85,
        shoulderYaw: 0.2,
        kakiKiri: Math.sin(t * 14) * 0.55,
        kakiKanan: -Math.sin(t * 14) * 0.55,
        stiffness: 112,
      };
    }
    if (mode === 8) {
      // 8: Selebrasi Bergoyang Ceria Penuh Irama (goyang pinggul, ayun tangan & kaki kompak)
      const sway = Math.sin(t * 7.2);
      return {
        bodyAngle: sway * 0.28,
        bodyYOffset: -Math.abs(sway) * 0.14,
        tanganKiri: -1.18 + sway * 0.42,
        tanganKanan: 1.18 + sway * 0.42,
        elbowBend: 0.48,
        shoulderYaw: 0.26,
        kakiKiri: -0.28 + sway * 0.34,
        kakiKanan: 0.28 + sway * 0.34,
        stiffness: 124,
      };
    }
    if (mode === 9) {
      // 9: Joget Pargoy Pinggul Ekstrem & Lengan Kincir Angin
      const pargoy = Math.sin(t * 11.5);
      return {
        bodyAngle: pargoy * 0.52,
        bodyYOffset: Math.abs(Math.cos(t * 11.5)) * 0.26 - 0.18,
        xOffset: Math.sin(t * 5.75) * 0.55,
        tanganKiri: -0.4 + Math.sin(t * 16) * 1.05,
        tanganKanan: 0.4 - Math.cos(t * 16) * 1.05,
        elbowBend: 0.55,
        shoulderYaw: 0.36,
        kakiKiri: -0.65 + pargoy * 0.72,
        kakiKanan: 0.65 + pargoy * 0.72,
        stiffness: 130,
      };
    }
    if (mode === 10) {
      // 10: Terbang Superman Kocak Mengapung di Udara
      return {
        bodyAngle: -1.14 + Math.sin(t * 8.5) * 0.12,
        bodyYOffset: 1.46 + Math.sin(t * 6.5) * 0.24,
        xOffset: Math.sin(t * 2.8) * 1.45,
        tanganKiri: -1.35 + Math.sin(t * 10) * 0.18,
        tanganKanan: -0.45 + Math.cos(t * 10) * 0.25,
        elbowBend: 0.22,
        shoulderYaw: 0.28,
        kakiKiri: 0.45 + Math.sin(t * 18) * 0.38,
        kakiKanan: 0.25 - Math.sin(t * 18) * 0.38,
        stiffness: 128,
      };
    }
    if (mode === 11) {
      // 11: Breakdance Kipas Angin Kaki di Rumput
      return {
        bodyAngle: Math.sin(t * 7.8) * 0.46,
        bodyYOffset: -0.94 + Math.abs(Math.sin(t * 10)) * 0.12,
        xOffset: Math.sin(t * 3.9) * 0.45,
        tanganKiri: 0.55 + Math.sin(t * 12) * 0.45,
        tanganKanan: -0.55 + Math.cos(t * 12) * 0.45,
        elbowBend: 0.65,
        shoulderYaw: 0.22,
        kakiKiri: -1.18 + Math.sin(t * 17) * 0.75,
        kakiKanan: 1.18 - Math.cos(t * 17) * 0.75,
        stiffness: 126,
      };
    }
    if (mode === 12) {
      // 12: Moonwalk Silat Mabuk Goyah
      const glide = Math.sin(t * 3.2);
      return {
        xOffset: glide * 1.85,
        bodyAngle: Math.sin(t * 6.4) * 0.48,
        bodyYOffset: -0.14 + Math.abs(Math.cos(t * 9.5)) * 0.18,
        tanganKiri: -1.25 + Math.sin(t * 9.5) * 0.75,
        tanganKanan: 0.35 + Math.cos(t * 9.5) * 0.75,
        elbowBend: 1.15,
        shoulderYaw: 0.42,
        kakiKiri: -0.25 + Math.sin(t * 15) * 0.65,
        kakiKanan: 0.25 - Math.sin(t * 15) * 0.65,
        stiffness: 126,
      };
    }
    if (mode === 13) {
      // 13: Lompat Bintang Histeris (Star Jump Ekstrem di Udara)
      const jumpWave = Math.abs(Math.sin(t * 5.2));
      return {
        bodyYOffset: jumpWave * 1.52,
        bodyAngle: Math.sin(t * 5.2) * 0.22,
        tanganKiri: -0.3 - jumpWave * 1.16,
        tanganKanan: 0.3 + jumpWave * 1.16,
        elbowBend: 0.22,
        shoulderYaw: 0.18,
        kakiKiri: -jumpWave * 1.12,
        kakiKanan: jumpWave * 1.12,
        stiffness: 134,
      };
    }
    // 14: Disko Patah-Patah Maju Mundur Sambil Menunjuk Langit
    const snap = Math.sin(t * 11) * 0.34 + Math.sin(t * 22) * 0.14;
    return {
      zOffset: Math.min(2.3, Math.max(0, t * 1.35)),
      xOffset: Math.sin(t * 4.2) * 0.75,
      bodyAngle: snap,
      bodyYOffset: Math.abs(Math.sin(t * 11)) * 0.18,
      tanganKiri: -1.42 + Math.sin(t * 11) * 0.28,
      tanganKanan: -0.55 + Math.cos(t * 11) * 0.75,
      elbowBend: 0.95,
      shoulderYaw: 0.38,
      kakiKiri: -0.28 + Math.sin(t * 11) * 0.48,
      kakiKanan: 0.28 - Math.sin(t * 11) * 0.48,
      stiffness: 130,
    };
  }
  if (emotion === 'disappointed') {
    const mode = Math.abs(variant) % DISAPPOINTED_VARIANT_COUNT;
    if (mode === 0) {
      // 0: Jongkok Menangis Sesenggukan Mengusap Wajah
      const sob = Math.sin(t * 15);
      return {
        bodyAngle: Math.sin(t * 6.5) * 0.18,
        bodyYOffset: -0.52 + sob * 0.05,
        tanganKiri: -1.28 + Math.sin(t * 12) * 0.22,
        tanganKanan: 1.28 - Math.sin(t * 12) * 0.22,
        elbowBend: 1.65,
        shoulderYaw: 0.35,
        kakiKiri: -0.82,
        kakiKanan: 0.82,
        stiffness: 94,
      };
    }
    if (mode === 1) {
      // 1: Nangis Tantrum Guling Tiduran Menghentak Kaki-Tangan di Rumput
      return {
        bodyAngle: -Math.PI / 2 + Math.sin(t * 14) * 0.08,
        bodyYOffset: -1.32,
        xOffset: Math.sin(t * 7) * 0.35,
        tanganKiri: 0.85 + Math.sin(t * 18) * 0.58,
        tanganKanan: 1.25 - Math.cos(t * 18) * 0.58,
        elbowBend: 0.45,
        kakiKiri: Math.sin(t * 20) * 0.72,
        kakiKanan: -Math.sin(t * 20) * 0.72,
        stiffness: 112,
      };
    }
    if (mode === 2) {
      // 2: Duduk di Lantai Sambil Menangis Konyol (kaki selonjor melebar di lantai + tangan mengusap mata & meronta kocak)
      const sob = Math.sin(t * 15);
      const rock = Math.sin(t * 7.5);
      return {
        bodyAngle: rock * 0.24,
        bodyYOffset: -0.62 + Math.abs(sob) * 0.03,
        tanganKiri: -1.18 + Math.sin(t * 16) * 0.36,
        tanganKanan: 1.18 - Math.cos(t * 16) * 0.36,
        elbowBend: 1.58,
        shoulderYaw: 0.34,
        kakiKiri: -1.36 + Math.sin(t * 13) * 0.14,
        kakiKanan: 1.36 - Math.sin(t * 13) * 0.14,
        stiffness: 108,
      };
    }
    if (mode === 3) {
      // 3: Nangis Frustrasi Menghentak Tanah & Meloncat Kecil Kesal
      return {
        hopVelocity: 3.6,
        bodyAngle: 0.32 + Math.sin(t * 12) * 0.16,
        tanganKiri: -0.45 + Math.sin(t * 18) * 0.9,
        tanganKanan: 0.45 - Math.sin(t * 18) * 0.9,
        elbowBend: 0.95,
        kakiKiri: -0.35 + Math.cos(t * 14) * 0.3,
        kakiKanan: 0.35 - Math.cos(t * 14) * 0.3,
        stiffness: 110,
      };
    }
    if (mode === 4) {
      // 4: Bergelantungan Lemas & Nangis di Tiang Atas Gawang
      return {
        bodyYOffset: 0.82,
        bodyAngle: Math.sin(t * 2.8) * 0.28,
        tanganKiri: -1.48,
        tanganKanan: 1.48,
        elbowBend: 0.2,
        kakiKiri: 0.18 + Math.sin(t * 6.5) * 0.25,
        kakiKanan: -0.18 - Math.sin(t * 6.5) * 0.25,
        stiffness: 105,
      };
    }
    if (mode === 5) {
      // 5: Lari Panik Kiri-Kanan Mengusap Air Mata
      return {
        xOffset: Math.sin(t * 4.5) * 2.1,
        bodyAngle: Math.sin(t * 11) * 0.25,
        tanganKiri: -1.35 + Math.sin(t * 14) * 0.2,
        tanganKanan: 1.35 - Math.sin(t * 14) * 0.2,
        elbowBend: 1.7,
        shoulderYaw: 0.38,
        kakiKiri: Math.sin(t * 13) * 0.55,
        kakiKanan: -Math.sin(t * 13) * 0.55,
        stiffness: 116,
      };
    }
    if (mode === 6) {
      // 6: Drama Sinetron Pingsan Patah Hati (sempoyongan lalu tumbang lemas di rumput)
      const fall = Math.min(1, Math.max(0, t / 0.65));
      const wobble = fall < 1 ? Math.sin(t * 16) * 0.22 * (1 - fall) : Math.sin(t * 8) * 0.05;
      return {
        bodyAngle: fall * 1.42 + wobble,
        bodyYOffset: -fall * 1.28,
        xOffset: fall * 0.45,
        tanganKiri: -1.1 + Math.sin(t * 10) * 0.18,
        tanganKanan: 1.1 - Math.sin(t * 10) * 0.18,
        elbowBend: 1.82,
        shoulderYaw: 0.32,
        kakiKiri: -0.18 + Math.sin(t * 6) * 0.14,
        kakiKanan: 0.28 - Math.sin(t * 6) * 0.14,
        stiffness: 98,
      };
    }
    if (mode === 7) {
      // 7: Merangkak Sedih Lambat Menggaruk Rumput
      return {
        bodyAngle: -1.24 + Math.sin(t * 8) * 0.08,
        bodyYOffset: -1.16,
        xOffset: Math.sin(t * 1.9) * 0.95,
        tanganKiri: 0.72 + Math.sin(t * 9) * 0.45,
        tanganKanan: 1.05 - Math.cos(t * 9) * 0.45,
        elbowBend: 0.55,
        shoulderYaw: 0.24,
        kakiKiri: -0.35 + Math.sin(t * 8) * 0.28,
        kakiKanan: 0.35 - Math.sin(t * 8) * 0.28,
        stiffness: 102,
      };
    }
    if (mode === 8) {
      // 8: Tepok Jidat & Gemetar Panik Histeris
      return {
        bodyAngle: Math.sin(t * 25) * 0.16,
        bodyYOffset: -0.34 + Math.sin(t * 18) * 0.09,
        tanganKiri: -1.36 + Math.sin(t * 17) * 0.28,
        tanganKanan: 1.36 - Math.cos(t * 17) * 0.28,
        elbowBend: 1.88,
        shoulderYaw: 0.4,
        kakiKiri: -0.58 + Math.sin(t * 20) * 0.18,
        kakiKanan: 0.58 - Math.sin(t * 20) * 0.18,
        stiffness: 118,
      };
    }
    if (mode === 9) {
      // 9: Terkulai Nyender Drama di Tiang Kanan Sambil Menutup Muka
      return {
        xOffset: 2.75,
        bodyAngle: -0.36 + Math.sin(t * 8.5) * 0.06,
        bodyYOffset: -0.14 + Math.sin(t * 14) * 0.04,
        tanganKiri: -1.32 + Math.sin(t * 12) * 0.2,
        tanganKanan: 1.38,
        elbowBend: 1.55,
        shoulderYaw: 0.32,
        kakiKiri: -0.22,
        kakiKanan: 0.34 + Math.sin(t * 7) * 0.12,
        stiffness: 104,
      };
    }
    if (mode === 10) {
      // 10: Tendang Angin Kesal Histeris (Ngamuk Kocak di Tempat)
      return {
        hopVelocity: 4.6,
        bodyAngle: Math.sin(t * 14) * 0.32,
        tanganKiri: -0.65 + Math.sin(t * 21) * 1.05,
        tanganKanan: 0.65 - Math.cos(t * 21) * 1.05,
        elbowBend: 0.72,
        shoulderYaw: 0.3,
        kakiKiri: -0.68 + Math.sin(t * 19) * 0.85,
        kakiKanan: 0.68 - Math.cos(t * 19) * 0.85,
        stiffness: 120,
      };
    }
    // 11: Jongkok Menggeleng Ngambek Maju-Mundur Berlebihan
    const sulk = Math.sin(t * 9.2);
    return {
      bodyYOffset: -0.58 + Math.abs(sulk) * 0.06,
      bodyAngle: sulk * 0.44,
      tanganKiri: 0.78,
      tanganKanan: -0.78,
      elbowBend: 1.95,
      shoulderYaw: 0.48,
      kakiKiri: -0.95 + Math.sin(t * 16) * 0.24,
      kakiKanan: 0.95 - Math.sin(t * 16) * 0.24,
      stiffness: 106,
    };
  }
  return null;
}

/**
 * Menghitung vektor kecepatan awal bola dari parameter bidikan tarik-dan-lepas.
 */
export function computeKickLaunchVelocity(params: KickParameters): {
  vx: number;
  vy: number;
  vz: number;
  curveAccelX: number;
  flightTime: number;
} {
  const power = clamp(params.power, 0.2, 1.0);
  const speedZ = 13.0 + power * 13.0; // 13.0 .. 26.0 m/s
  const distZ = BALL_START_Z - GOAL_Z;
  const flightTime = distZ / speedZ;

  // Kompensasi efek lengkung & gravitasi agar titik akhir sesuai bidikan
  const curveAccelX = clamp(params.curve, -1, 1) * (4.2 + power * 4.5);
  const vx = (params.targetX - 0.5 * curveAccelX * flightTime * flightTime) / flightTime;
  const vy =
    (params.targetY - BALL_RADIUS + 0.5 * BALL_GRAVITY * flightTime * flightTime) /
    flightTime;

  return {
    vx,
    vy,
    vz: -speedZ,
    curveAccelX,
    flightTime,
  };
}

export function launchBall(ball: BallState, params: KickParameters): void {
  resetBallState(ball);
  const launch = computeKickLaunchVelocity(params);
  ball.vx = launch.vx;
  ball.vy = launch.vy;
  ball.vz = launch.vz;
  ball.curveAccelX = launch.curveAccelX;
  ball.spinY = -params.curve * 16.0;
  ball.spinX = -10.5 - params.power * 9.0;
  ball.spinZ = params.curve * 4.5;
  ball.active = true;
}

/**
 * Menghasilkan titik-titik garis panduan bidikan (aim trajectory) sebelum bola ditendang.
 */
export function sampleAimTrajectory(
  params: KickParameters,
  steps = 16
): Array<{ x: number; y: number; z: number }> {
  const launch = computeKickLaunchVelocity(params);
  const points: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 1; i <= steps; i++) {
    const t = (i / steps) * launch.flightTime;
    const x = launch.vx * t + 0.5 * launch.curveAccelX * t * t;
    const y = Math.max(
      BALL_RADIUS,
      BALL_RADIUS + launch.vy * t - 0.5 * BALL_GRAVITY * t * t
    );
    const z = BALL_START_Z + launch.vz * t;
    points.push({ x, y, z });
  }
  return points;
}

/**
 * Menghitung 5 kapsul hitbox dunia (badan, tangan kiri/kanan, kaki kiri/kanan) dari pose kiper Wayang saat ini.
 */
export function computeWayangHitCapsules(
  puppet: PuppetPhysicsState,
  config: PuppetRigConfig = GOALKEEPER_RIG_CONFIG,
  scale: number = KEEPER_SCALE
): HitCapsule[] {
  const ppu = config.pixelsPerUnit;
  const cosB = Math.cos(puppet.bodyAngle);
  const sinB = Math.sin(puppet.bodyAngle);

  const toWorld = (lx: number, ly: number): { x: number; y: number } => ({
    x: (puppet.bodyX + lx * cosB - ly * sinB) * scale,
    y: (puppet.bodyY + lx * sinB + ly * cosB) * scale,
  });

  // 1. Kapsul Badan + Kepala Wayang (dari pangkal bawah jubah ke ujung mahkota)
  const bodyLow = toWorld(0, -1.45);
  const bodyHigh = toWorld(0, 1.55);
  const capsules: HitCapsule[] = [
    {
      part: 'body',
      ax: bodyLow.x,
      ay: bodyLow.y,
      bx: bodyHigh.x,
      by: bodyHigh.y,
      radius: 0.48 * scale,
    },
  ];

  // 2. Kapsul Tangan & Kaki tersambung sesuai sudut sendi masing-masing dengan jangkauan tepi gawang
  for (const id of LIMB_IDS) {
    const limbCfg = config.limbs[id];
    const pivot = computePivotWorldPos(
      puppet.bodyX,
      puppet.bodyY,
      puppet.bodyAngle,
      limbCfg,
      config
    );
    const totalAngle = puppet.bodyAngle + puppet.limbs[id].angle;
    const cosL = Math.cos(totalAngle);
    const sinL = Math.sin(totalAngle);

    // Titik ujung ekstremitas terjauh dari poros engsel
    const tipPx = limbCfg.extremityPointsPx[0];
    const tipLx = (tipPx.x / ppu) * 1.15;
    const tipLy = (-tipPx.y / ppu) * 1.15;

    const ax = pivot.x * scale;
    const ay = pivot.y * scale;
    const bx = (pivot.x + tipLx * cosL - tipLy * sinL) * scale;
    const by = (pivot.y + tipLx * sinL + tipLy * cosL) * scale;

    const isArm = id === 'tanganKiri' || id === 'tanganKanan';
    capsules.push({
      part: id,
      ax,
      ay,
      bx,
      by,
      radius: (isArm ? 0.42 : 0.38) * scale,
    });
  }

  return capsules;
}

function closestPointOnSegment2D(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { cx: number; cy: number; t: number; dist: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  const t = lenSq > 1e-6 ? clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1) : 0;
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  return { cx, cy, t, dist: Math.hypot(px - cx, py - cy) };
}

export interface BallStepEvents {
  outcome?: KickOutcome;
  hitKeeperPart?: 'body' | LimbId;
  catchStyle?: CatchStyle;
  hitPost?: boolean;
  hitNet?: boolean;
  bouncedGround?: boolean;
}

function positionCaughtBall(ball: BallState, puppet: PuppetPhysicsState): void {
  const style = ball.catchStyle ?? 'two_hands_clamp';
  const keeperX = puppet.bodyX * KEEPER_SCALE;
  const keeperY = puppet.bodyY * KEEPER_SCALE;

  if (style === 'two_hands_clamp' || style === 'body_trap') {
    ball.x = keeperX + ball.caughtLocalOffset.x * 0.14;
    ball.y = Math.max(BALL_RADIUS, (puppet.bodyY + 0.12) * KEEPER_SCALE);
    ball.z = KEEPER_Z + 0.24;
    return;
  } else if (style === 'two_legs_clamp') {
    ball.x = keeperX;
    ball.y = Math.max(BALL_RADIUS, (puppet.bodyY - 1.1) * KEEPER_SCALE);
  } else if (style === 'post_limb_pin') {
    ball.x = ball.catchPinSide * (GOAL_HALF_WIDTH - BALL_RADIUS - 0.12);
    ball.y = Math.max(BALL_RADIUS, keeperY + 0.05);
  } else if (style === 'post_head_pin') {
    ball.x = ball.catchPinSide * (GOAL_HALF_WIDTH - BALL_RADIUS - 0.1);
    ball.y = Math.max(BALL_RADIUS, (puppet.bodyY + 1.05) * KEEPER_SCALE);
  } else if (style === 'head_butt') {
    ball.x = keeperX;
    ball.y = Math.max(BALL_RADIUS, (puppet.bodyY + 1.35) * KEEPER_SCALE);
  } else {
    const capsules = computeWayangHitCapsules(puppet);
    const cap = capsules.find((c) => c.part === ball.caughtPart) ?? capsules[0];
    const handX = cap.ax + (cap.bx - cap.ax) * 0.82;
    const handY = cap.ay + (cap.by - cap.ay) * 0.82;
    ball.x = handX + ball.caughtLocalOffset.x;
    ball.y = Math.max(BALL_RADIUS, handY + ball.caughtLocalOffset.y);
  }
  ball.z = KEEPER_Z + 0.18;
}

export function releaseCaughtBall(ball: BallState): void {
  if (ball.caughtPart === null) return;
  ball.caughtPart = null;
  ball.curveAccelX = 0;
  ball.vy = 0.55;
  ball.vz = 1.15;
  ball.vx = ball.catchPinSide * -0.45;
  ball.isSettled = false;
}

function stepBallPhysicsSingle(
  ball: BallState,
  puppet: PuppetPhysicsState,
  dt: number,
  options: {
    allowKeeperCollision: boolean;
    isPlayerKeeper: boolean;
    catchStyleRoll?: number;
  },
  events: BallStepEvents
): void {
  const prevZ = ball.z;
  const isOnGround = ball.y <= BALL_RADIUS + 0.006 && Math.abs(ball.vy) < 0.35;

  if (!ball.isSettled) {
    if (!isOnGround) {
      ball.vx += ball.curveAccelX * dt;
      ball.vy -= BALL_GRAVITY * dt;
      const airDrag = Math.exp(-0.06 * dt);
      ball.vx *= airDrag;
      ball.vz *= airDrag;
    } else {
      // Bola menggelinding di rumput: gesekan rumput memperlambat hingga diam
      ball.y = BALL_RADIUS;
      ball.curveAccelX = 0;
      ball.vy = 0;
      const rollDrag = Math.exp(-2.85 * dt);
      ball.vx *= rollDrag;
      ball.vz *= rollDrag;
      ball.spinX = ball.vz / BALL_RADIUS;
      ball.spinZ = -ball.vx / BALL_RADIUS;
      ball.spinY *= Math.exp(-4.0 * dt);

      if (Math.hypot(ball.vx, ball.vz) < 0.085) {
        ball.vx = 0;
        ball.vz = 0;
        ball.spinX = 0;
        ball.spinY = 0;
        ball.spinZ = 0;
        ball.isSettled = true;
      }
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;

    // Rotasi bola visual
    ball.rotX += ball.spinX * dt;
    ball.rotY += ball.spinY * dt;
    ball.rotZ += ball.spinZ * dt;
  }

  // Pantulan tanah nyata (memantul-mantul mengecil sampai menggelinding lalu diam)
  if (ball.y < BALL_RADIUS) {
    ball.y = BALL_RADIUS;
    if (ball.vy < -0.35) {
      const restitution = ball.inGoalNet ? 0.34 : ball.hitPost ? 0.52 : 0.46;
      ball.vy = -ball.vy * restitution;
      ball.vx *= 0.85;
      ball.vz *= 0.85;
      ball.curveAccelX = 0;
      ball.spinX = ball.vz / BALL_RADIUS;
      ball.spinZ = -ball.vx / BALL_RADIUS;
      events.bouncedGround = true;
    } else {
      ball.vy = 0;
    }
  }

  // 1. Cek tabrakan dengan kapsul kiper Wayang saat bola melewati bidang kiper
  if (
    options.allowKeeperCollision &&
    !ball.hasCrossedGoalPlane &&
    ball.vz < 0 &&
    prevZ >= KEEPER_Z - 0.35 &&
    ball.z <= KEEPER_Z + 0.38
  ) {
    const capsules = computeWayangHitCapsules(puppet);
    let bestHit: {
      cap: HitCapsule;
      cx: number;
      cy: number;
      t: number;
      dist: number;
    } | null = null;

    for (const cap of capsules) {
      const hit = closestPointOnSegment2D(ball.x, ball.y, cap.ax, cap.ay, cap.bx, cap.by);
      const hitThreshold = cap.radius + BALL_RADIUS + (options.isPlayerKeeper ? 0.06 : 0.02);
      if (hit.dist <= hitThreshold) {
        if (!bestHit || hit.dist < bestHit.dist) {
          bestHit = { cap, ...hit };
        }
      }
    }

    if (bestHit) {
      events.hitKeeperPart = bestHit.cap.part;
      const ballSpeed = Math.hypot(ball.vx, ball.vy, ball.vz);
      const roll = options.catchStyleRoll ?? Math.random();
      const chosenStyle = selectCatchStyle(roll);
      events.catchStyle = chosenStyle;
      ball.catchStyle = chosenStyle;
      ball.catchPinSide = ball.x >= 0 ? 1 : -1;
      ball.sillyTrickVariant = Math.floor(roll * 99) % 3;
      ball.catchHitPoint = { x: bestHit.cx, y: bestHit.cy, z: KEEPER_Z + 0.14 };

      // Jika bola mengenai badan (bukan tangan) dan bukan tangkapan badan/tiang, pantulkan ke tanah
      const isBodyBounce =
        bestHit.cap.part === 'body' &&
        chosenStyle !== 'body_trap' &&
        chosenStyle !== 'post_limb_pin' &&
        chosenStyle !== 'post_head_pin' &&
        chosenStyle !== 'silly_trick';
      const isHeadPunch = chosenStyle === 'head_butt';
      const isRocketDeflect =
        chosenStyle === 'two_hands_clamp' && ballSpeed > 24.5 && !options.isPlayerKeeper && roll > 0.48;

      if (!isBodyBounce && !isHeadPunch && !isRocketDeflect) {
        ball.caughtPart = bestHit.cap.part;
        ball.caughtLocalOffset = {
          x: clamp(ball.x - (bestHit.cap.ax + (bestHit.cap.bx - bestHit.cap.ax) * 0.82), -0.16, 0.16),
          y: clamp(ball.y - (bestHit.cap.ay + (bestHit.cap.by - bestHit.cap.ay) * 0.82), -0.16, 0.16),
        };
        positionCaughtBall(ball, puppet);
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        ball.curveAccelX = 0;
        if (!events.outcome) events.outcome = 'caught';
        return;
      } else {
        // Bola mengenai badan/kepala atau ditepis: memantul pendek ke tanah, sedikit memantul lalu diam
        const nx = ball.x - bestHit.cx;
        const ny = ball.y - bestHit.cy;
        const nLen = Math.hypot(nx, ny) || 1;
        const dirX = (nx / nLen) * 0.42 + (ball.x >= 0 ? 0.22 : -0.22);

        ball.z = KEEPER_Z + BALL_RADIUS + 0.08;
        ball.vx = dirX * (2.4 + ballSpeed * 0.1);
        ball.vy = isHeadPunch ? 2.2 : clamp(ball.vy * 0.12 + 0.9, -0.5, 1.8);
        ball.vz = clamp(Math.abs(ball.vz) * 0.14 + 1.35, 1.4, 3.6);
        ball.curveAccelX = 0;
        ball.isSettled = false;
        if (!events.outcome) events.outcome = 'saved';
        return;
      }
    }
  }

  // 2. Cek tabrakan silinder 3D nyata dengan tiang kiri, tiang kanan, dan mistar atas
  if (!ball.hitPost && !ball.inGoalNet && !ball.isSettled) {
    const postRadiusSum = POST_RADIUS + BALL_RADIUS;
    const dxLeft = ball.x - -GOAL_HALF_WIDTH;
    const dxRight = ball.x - GOAL_HALF_WIDTH;
    const dzGoal = ball.z - GOAL_Z;

    const dLeft = ball.y <= GOAL_HEIGHT + POST_RADIUS ? Math.hypot(dxLeft, dzGoal) : Infinity;
    const dRight = ball.y <= GOAL_HEIGHT + POST_RADIUS ? Math.hypot(dxRight, dzGoal) : Infinity;
    const dTop =
      Math.abs(ball.x) <= GOAL_HALF_WIDTH + POST_RADIUS
        ? Math.hypot(ball.y - GOAL_HEIGHT, dzGoal)
        : Infinity;

    const minDist = Math.min(dLeft, dRight, dTop);
    if (minDist <= postRadiusSum) {
      let hitBar: 'left' | 'right' | 'top' = 'top';
      let postCx = 0;
      let postCy = GOAL_HEIGHT;

      if (dLeft <= dRight && dLeft <= dTop) {
        hitBar = 'left';
        postCx = -GOAL_HALF_WIDTH;
        postCy = Math.min(GOAL_HEIGHT, Math.max(BALL_RADIUS, ball.y));
      } else if (dRight <= dLeft && dRight <= dTop) {
        hitBar = 'right';
        postCx = GOAL_HALF_WIDTH;
        postCy = Math.min(GOAL_HEIGHT, Math.max(BALL_RADIUS, ball.y));
      } else {
        hitBar = 'top';
        postCx = clamp(ball.x, -GOAL_HALF_WIDTH, GOAL_HALF_WIDTH);
        postCy = GOAL_HEIGHT;
      }

      // Proyeksi titik lintasan bola tepat pada bidang gawang (z = GOAL_Z)
      // agar tembakan diagonal ke tengah tiang tetap terbaca mengenai bagian tengah.
      const dtToGoal =
        Math.abs(ball.vz) > 0.5 ? clamp((GOAL_Z - ball.z) / ball.vz, -0.02, 0.06) : 0;
      const projX = ball.x + ball.vx * dtToGoal;
      const projY = ball.y + ball.vy * dtToGoal;

      // Bagian tengah mistar/tiang adalah pita di sekitar sumbu tiang (~0.75 * POST_RADIUS).
      // Jika kena bagian dalam -> memantul masuk ke gawang; jika bagian tengah/luar -> memantul ke luar.
      const innerThreshold = POST_RADIUS * 0.75;
      const isInnerHit =
        hitBar === 'left'
          ? projX > -GOAL_HALF_WIDTH + innerThreshold && projY < GOAL_HEIGHT - innerThreshold
          : hitBar === 'right'
            ? projX < GOAL_HALF_WIDTH - innerThreshold && projY < GOAL_HEIGHT - innerThreshold
            : projY < GOAL_HEIGHT - innerThreshold &&
              Math.abs(projX) < GOAL_HALF_WIDTH - innerThreshold;

      let nx = ball.x - postCx;
      let ny = ball.y - postCy;
      let nz = ball.z - GOAL_Z;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;

      const inSpeed = Math.hypot(ball.vx, ball.vy, ball.vz) || 1;
      const inVzAbs = Math.abs(ball.vz);

      if (isInnerHit) {
        // Pantulan dari sisi dalam tiang/mistar mengarah ke dalam gawang
        const vDotN = ball.vx * nx + ball.vy * ny + ball.vz * nz;
        if (vDotN < 0) {
          const restitution = 0.62;
          ball.vx -= (1 + restitution) * vDotN * nx;
          ball.vy -= (1 + restitution) * vDotN * ny;
          ball.vz -= (1 + restitution) * vDotN * nz;
        }

        if (hitBar === 'left') {
          ball.vx = Math.max(Math.abs(ball.vx), inSpeed * 0.22, 2.4);
          ball.x = Math.max(ball.x, -GOAL_HALF_WIDTH + Math.max(0.16, postRadiusSum * 0.55));
        } else if (hitBar === 'right') {
          ball.vx = -Math.max(Math.abs(ball.vx), inSpeed * 0.22, 2.4);
          ball.x = Math.min(ball.x, GOAL_HALF_WIDTH - Math.max(0.16, postRadiusSum * 0.55));
        } else {
          ball.vy = -Math.max(Math.abs(ball.vy), inSpeed * 0.24, 2.5);
          ball.y = Math.min(ball.y, GOAL_HEIGHT - Math.max(0.16, postRadiusSum * 0.55));
        }

        ball.vz = -Math.max(4.0, inVzAbs * 0.62);
        ball.z = Math.min(ball.z, GOAL_Z + 0.08);
      } else {
        // Bagian tengah atau luar mistar/tiang: dorong keluar dan pantulkan menjauh ke lapangan
        ball.x = postCx + nx * (postRadiusSum + 0.025);
        ball.y = Math.max(BALL_RADIUS, postCy + ny * (postRadiusSum + 0.025));
        ball.z = GOAL_Z + Math.max(nz, 0.25) * (postRadiusSum + 0.025);

        const vDotN = ball.vx * nx + ball.vy * ny + ball.vz * nz;
        if (vDotN < 0) {
          const restitution = 0.62;
          ball.vx -= (1 + restitution) * vDotN * nx;
          ball.vy -= (1 + restitution) * vDotN * ny;
          ball.vz -= (1 + restitution) * vDotN * nz;
        }
        if (ball.vz <= 0.6) {
          ball.vz = Math.max(2.6, inVzAbs * 0.58);
        }
        if (hitBar === 'left' && ball.x <= postCx && ball.vx > -0.4) {
          ball.vx = Math.min(ball.vx, -1.2);
        } else if (hitBar === 'right' && ball.x >= postCx && ball.vx < 0.4) {
          ball.vx = Math.max(ball.vx, 1.2);
        } else if (hitBar === 'top' && ball.y >= postCy && ball.vy < 0.8) {
          ball.vy = Math.max(ball.vy, 1.4);
        }
      }

      ball.hitPost = true;
      ball.isSettled = false;
      events.hitPost = true;
      ball.postHitPoint = { x: postCx, y: postCy, z: GOAL_Z };
      ball.curveAccelX = 0;
      ball.spinX = ball.vz / BALL_RADIUS;
      ball.spinZ = -ball.vx / BALL_RADIUS;
      if (!isInnerHit && !ball.hasCrossedGoalPlane && !events.outcome) {
        events.outcome = 'post';
      }
      return;
    }
  }

  // Deteksi melewati garis gawang (Goal atau Meleset)
  if (!ball.hasCrossedGoalPlane && ball.vz < 0 && prevZ >= GOAL_Z - 0.3 && ball.z <= GOAL_Z) {
    if (
      Math.abs(ball.x) < GOAL_HALF_WIDTH - BALL_RADIUS * 0.25 &&
      ball.y < GOAL_HEIGHT - BALL_RADIUS * 0.25
    ) {
      ball.hasCrossedGoalPlane = true;
      ball.inGoalNet = true;
      ball.netImpactX = ball.x;
      ball.netImpactY = ball.y;
      ball.netRippleStrength = 1.0;
      events.hitNet = true;
      if (!events.outcome) events.outcome = 'goal';
    } else if (ball.z <= GOAL_Z - 0.15) {
      ball.hasCrossedGoalPlane = true;
      if (!events.outcome) events.outcome = 'missed';
    }
  }

  // 3. Jika bola masuk ke gawang, jaring menyerap energi sehingga bola jatuh ke tanah, memantul kecil & diam
  if (ball.inGoalNet) {
    if (ball.z < GOAL_Z - GOAL_DEPTH + BALL_RADIUS) {
      ball.z = GOAL_Z - GOAL_DEPTH + BALL_RADIUS;
      ball.vz = Math.min(0.65, Math.abs(ball.vz) * 0.08);
      ball.vx *= 0.22;
      ball.vy = Math.min(ball.vy * 0.22, 0.25);
      ball.curveAccelX = 0;
      ball.netRippleStrength = Math.max(ball.netRippleStrength, 0.9);
    } else if (ball.z > GOAL_Z - BALL_RADIUS) {
      ball.z = GOAL_Z - BALL_RADIUS;
      ball.vz = -Math.abs(ball.vz) * 0.15;
    }
    if (ball.x < -GOAL_HALF_WIDTH + BALL_RADIUS) {
      ball.x = -GOAL_HALF_WIDTH + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.25;
    } else if (ball.x > GOAL_HALF_WIDTH - BALL_RADIUS) {
      ball.x = GOAL_HALF_WIDTH - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.25;
    }
    if (ball.y > GOAL_HEIGHT - BALL_RADIUS) {
      ball.y = GOAL_HEIGHT - BALL_RADIUS;
      ball.vy = -Math.abs(ball.vy) * 0.22;
    }
  }

  // Dekay getaran jaring
  if (ball.netRippleStrength > 0) {
    ball.netRippleStrength = Math.max(0, ball.netRippleStrength - dt * 1.15);
  }
}

/**
 * Memajukan simulasi bola dengan sub-stepping agar bola cepat tidak menembus tiang/kiper,
 * sekaligus menjaga hukum gravitasi, pantulan, gesekan rumput, dan jaring gawang tetap realistis.
 */
export function stepBallPhysics(
  ball: BallState,
  puppet: PuppetPhysicsState,
  dt: number,
  options: {
    allowKeeperCollision: boolean;
    isPlayerKeeper: boolean;
    catchStyleRoll?: number;
  }
): BallStepEvents {
  const events: BallStepEvents = {};
  if (!ball.active || dt <= 0) return events;

  // Jika bola tertangkap dan sedang menempel di kiper Wayang
  if (ball.caughtPart !== null) {
    positionCaughtBall(ball, puppet);
    return events;
  }

  const subSteps = Math.min(8, Math.max(1, Math.ceil(dt / 0.006)));
  const subDt = dt / subSteps;

  for (let s = 0; s < subSteps; s++) {
    stepBallPhysicsSingle(
      ball,
      puppet,
      subDt,
      {
        allowKeeperCollision: options.allowKeeperCollision && !events.outcome,
        isPlayerKeeper: options.isPlayerKeeper,
        catchStyleRoll: options.catchStyleRoll,
      },
      events
    );
    if (ball.caughtPart !== null) break;
  }

  return events;
}
