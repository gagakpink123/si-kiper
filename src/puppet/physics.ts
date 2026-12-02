import {
  evaluatePresetPose,
  type AnimationPreset,
  type PresetPose,
} from './presets';
import {
  computeLowestPuppetY,
  computePivotWorldPos,
  LIMB_IDS,
  type LimbId,
  type PuppetRigConfig,
} from './rigConfig';

export { evaluatePresetPose, type AnimationPreset, type PresetPose };

export type DragTarget = 'body' | LimbId | null;

export interface PcControlInput {
  moveDir: -1 | 0 | 1;
  crouch: boolean;
  jumpElapsed: number | null;
  superJumpActive?: boolean;
  superJumpTrigger?: boolean;
  superSpeed?: boolean;
  raiseArmLeft: boolean;
  raiseArmRight: boolean;
  raiseBothArms?: boolean;
  clampHands?: boolean;
  raiseLegLeft: boolean;
  raiseLegRight: boolean;
  raiseBothLegs?: boolean;
  leanDir?: -1 | 0 | 1;
  lieSide?: -1 | 0 | 1;
  bodyAngleOverride?: number | null;
  allowUnwrappedAngle?: boolean;
  walkTime: number;
  screenHalfWidth?: number;
  screenMaxJumpY?: number;
}

export const PC_JUMP_DURATION = 0.62;
export const PC_SUPER_JUMP_VELOCITY = 21.0;

export interface LimbMotionState {
  angle: number;
  angularVel: number;
}

export interface PuppetPhysicsState {
  bodyX: number;
  bodyY: number;
  bodyAngle: number;
  velX: number;
  velY: number;
  velAngle: number;
  limbs: Record<LimbId, LimbMotionState>;
  prevPivotWorld: Record<LimbId, { x: number; y: number }>;
  prevPivotVel: Record<LimbId, { vx: number; vy: number }>;
  isGrounded: boolean;
}

export type CenterPosition = 'center' | 'top' | 'bottom';

export interface KeeperPoseOverride {
  bodyAngle?: number;
  bodyYOffset?: number;
  xOffset?: number;
  allowUnwrappedAngle?: boolean;
  hopVelocity?: number;
  zOffset?: number;
  spinY?: number;
  elbowBend?: number;
  shoulderYaw?: number;
  tanganKiri?: number;
  tanganKanan?: number;
  kakiKiri?: number;
  kakiKanan?: number;
  stiffness?: number;
}

export interface PhysicsStepOptions {
  gravityEnabled: boolean;
  autoCenterEnabled?: boolean;
  centerPosition?: CenterPosition;
  lockUpright?: boolean;
  targetBodyX?: number | null;
  targetBodyY?: number | null;
  pcInput?: PcControlInput;
  preset: AnimationPreset;
  presetTime: number;
  dragTarget: DragTarget;
  keeperAgileMode?: boolean;
  superSpeed?: boolean;
  reactionPose?: KeeperPoseOverride | null;
}

export interface PhysicsStepEvents {
  landedImpact: number;
  maxLimbSpeed: number;
}

export const WORLD_GRAVITY = 18.0;
export const TOP_CENTER_OFFSET_Y = 0.62;
export const BOTTOM_CENTER_OFFSET_Y = -1.25;
const FLOOR_RESTITUTION = 0.26;
const BODY_RESTORE_STIFFNESS = 14.0;
const BODY_RESTORE_DAMPING = 5.5;
const CENTER_SPRING_STIFFNESS = 12.5;
const CENTER_SPRING_DAMPING = 7.1;
const SUBSTEPS = 2;

export function createInitialPhysicsState(config: PuppetRigConfig): PuppetPhysicsState {
  const bodyX = config.body.baseWorldX;
  const bodyY = config.body.baseWorldY;
  const bodyAngle = 0;

  const prevPivotWorld = {} as Record<LimbId, { x: number; y: number }>;
  const prevPivotVel = {} as Record<LimbId, { vx: number; vy: number }>;

  for (const id of LIMB_IDS) {
    prevPivotWorld[id] = computePivotWorldPos(bodyX, bodyY, bodyAngle, config.limbs[id], config);
    prevPivotVel[id] = { vx: 0, vy: 0 };
  }

  return {
    bodyX,
    bodyY,
    bodyAngle,
    velX: 0,
    velY: 0,
    velAngle: 0,
    limbs: {
      tanganKiri: { angle: 0, angularVel: 0 },
      tanganKanan: { angle: 0, angularVel: 0 },
      kakiKiri: { angle: 0, angularVel: 0 },
      kakiKanan: { angle: 0, angularVel: 0 },
    },
    prevPivotWorld,
    prevPivotVel,
    isGrounded: true,
  };
}

export function resetPhysicsState(state: PuppetPhysicsState, config: PuppetRigConfig): void {
  state.bodyX = config.body.baseWorldX;
  state.bodyY = config.body.baseWorldY;
  state.bodyAngle = 0;
  state.velX = 0;
  state.velY = 0;
  state.velAngle = 0;
  state.isGrounded = true;

  for (const id of LIMB_IDS) {
    state.limbs[id].angle = 0;
    state.limbs[id].angularVel = 0;
    state.prevPivotWorld[id] = computePivotWorldPos(
      state.bodyX,
      state.bodyY,
      state.bodyAngle,
      config.limbs[id],
      config
    );
    state.prevPivotVel[id] = { vx: 0, vy: 0 };
  }
}

export function haltPuppetMotion(state: PuppetPhysicsState, config: PuppetRigConfig): void {
  state.velX = 0;
  state.velY = 0;
  state.velAngle = 0;

  if (Math.abs(state.bodyAngle) > Math.PI) {
    state.bodyAngle = normalizeAngle(state.bodyAngle);
  }

  for (const id of LIMB_IDS) {
    state.limbs[id].angularVel = 0;
    state.prevPivotWorld[id] = computePivotWorldPos(
      state.bodyX,
      state.bodyY,
      state.bodyAngle,
      config.limbs[id],
      config
    );
    state.prevPivotVel[id] = { vx: 0, vy: 0 };
  }

  const lowestY = computeLowestPuppetY(
    state.bodyY,
    state.bodyAngle,
    getLimbAngleRecord(state),
    config
  );
  if (lowestY < config.floorY) {
    state.bodyY += config.floorY - lowestY;
  }
  state.isGrounded = lowestY <= config.floorY + 0.03;
}

function getLimbAngleRecord(state: PuppetPhysicsState): Record<LimbId, number> {
  return {
    tanganKiri: state.limbs.tanganKiri.angle,
    tanganKanan: state.limbs.tanganKanan.angle,
    kakiKiri: state.limbs.kakiKiri.angle,
    kakiKanan: state.limbs.kakiKanan.angle,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function normalizeAngle(angle: number): number {
  let a = angle % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function stepPuppetPhysics(
  state: PuppetPhysicsState,
  config: PuppetRigConfig,
  options: PhysicsStepOptions,
  rawDt: number
): PhysicsStepEvents {
  const dtTotal = Math.min(Math.max(rawDt, 0.0001), 0.045);
  const events: PhysicsStepEvents = { landedImpact: 0, maxLimbSpeed: 0 };

  const autoCenterEnabled = options.autoCenterEnabled ?? true;
  const hasExplicitTarget = options.targetBodyX !== undefined && options.targetBodyX !== null;
  const hasExplicitTargetY = options.targetBodyY !== undefined && options.targetBodyY !== null;
  const centerPosition = options.centerPosition ?? 'center';
  const defaultBaseY = config.body.baseWorldY;
  const centerOffsetY =
    autoCenterEnabled && centerPosition === 'top'
      ? TOP_CENTER_OFFSET_Y
      : autoCenterEnabled && centerPosition === 'bottom'
        ? BOTTOM_CENTER_OFFSET_Y
        : 0;
  const anchorY = hasExplicitTargetY ? options.targetBodyY! : defaultBaseY + centerOffsetY;
  const effectiveFloorY =
    autoCenterEnabled && centerPosition === 'bottom'
      ? config.floorY + BOTTOM_CENTER_OFFSET_Y
      : config.floorY;

  const boundHalfWidth = clamp(
    options.pcInput?.screenHalfWidth ?? config.stageHalfWidth,
    0.8,
    config.stageHalfWidth
  );
  const anchorX = clamp(
    hasExplicitTarget ? options.targetBodyX! : config.body.baseWorldX,
    -boundHalfWidth,
    boundHalfWidth
  );
  const pc = options.pcInput;

  // Mode animasi preset berirama (jika tidak sedang di-drag)
  if (options.preset !== 'none' && options.dragTarget === null) {
    const pose = evaluatePresetPose(options.preset, options.presetTime);
    const baseCenterX = autoCenterEnabled || hasExplicitTarget ? anchorX : state.bodyX;
    const baseCenterY =
      hasExplicitTargetY || autoCenterEnabled ? anchorY : defaultBaseY;
    const targetX = clamp(
      baseCenterX + pose.bodyXOffset,
      -boundHalfWidth,
      boundHalfWidth
    );
    const targetY = baseCenterY + pose.bodyYOffset;
    const alpha = 1 - Math.exp(-14 * dtTotal);

    state.velX = (targetX - state.bodyX) / dtTotal;
    state.velY = (targetY - state.bodyY) / dtTotal;
    state.velAngle = (pose.bodyAngle - state.bodyAngle) / dtTotal;

    state.bodyX += (targetX - state.bodyX) * alpha;
    state.bodyY += (targetY - state.bodyY) * alpha;
    state.bodyAngle += (pose.bodyAngle - state.bodyAngle) * alpha;

    for (const id of LIMB_IDS) {
      const targetAngle = pose.limbs[id];
      const nextAngle =
        state.limbs[id].angle + (targetAngle - state.limbs[id].angle) * alpha;
      state.limbs[id].angularVel = (nextAngle - state.limbs[id].angle) / dtTotal;
      state.limbs[id].angle = nextAngle;
      state.prevPivotWorld[id] = computePivotWorldPos(
        state.bodyX,
        state.bodyY,
        state.bodyAngle,
        config.limbs[id],
        config
      );
      state.prevPivotVel[id] = { vx: state.velX, vy: state.velY };
      events.maxLimbSpeed = Math.max(events.maxLimbSpeed, Math.abs(state.limbs[id].angularVel));
    }

    const lowestY = computeLowestPuppetY(
      state.bodyY,
      state.bodyAngle,
      getLimbAngleRecord(state),
      config
    );
    if (lowestY < effectiveFloorY) {
      state.bodyY += effectiveFloorY - lowestY;
    }
    state.isGrounded = lowestY <= effectiveFloorY + 0.03;
    return events;
  }

  // Normalisasi sudut badan saat keluar dari gerakan salto
  const allowUnwrapped = Boolean(
    options.reactionPose?.allowUnwrappedAngle || pc?.allowUnwrappedAngle
  );
  if (Math.abs(state.bodyAngle) > Math.PI && !allowUnwrapped) {
    state.bodyAngle = normalizeAngle(state.bodyAngle);
  }

  const hasPcAction = Boolean(
    pc &&
      (pc.moveDir !== 0 ||
        pc.crouch ||
        pc.jumpElapsed !== null ||
        pc.superJumpActive ||
        pc.superJumpTrigger ||
        pc.raiseArmLeft ||
        pc.raiseArmRight ||
        pc.raiseBothArms ||
        pc.clampHands ||
        pc.raiseLegLeft ||
        pc.raiseLegRight ||
        pc.raiseBothLegs ||
        (pc.leanDir ?? 0) !== 0 ||
        (pc.lieSide ?? 0) !== 0 ||
        pc.bodyAngleOverride != null)
  );

  // Mode pose kaku / melayang (gravitasi nonaktif & tidak ada input PC aktif)
  if (!options.gravityEnabled && !hasPcAction) {
    if (options.dragTarget !== 'body') {
      if (autoCenterEnabled || hasExplicitTarget || hasExplicitTargetY) {
        const centerAlpha = 1 - Math.exp(-7.5 * dtTotal);
        if (autoCenterEnabled || hasExplicitTarget) {
          state.bodyX += (anchorX - state.bodyX) * centerAlpha;
        }
        if (
          hasExplicitTargetY ||
          (autoCenterEnabled && (centerPosition === 'top' || centerPosition === 'bottom'))
        ) {
          state.bodyY += (anchorY - state.bodyY) * centerAlpha;
        }
      }
      state.velX = 0;
      state.velY = 0;
      state.velAngle = 0;
    }
    for (const id of LIMB_IDS) {
      if (options.dragTarget !== id) {
        state.limbs[id].angularVel = 0;
      } else {
        events.maxLimbSpeed = Math.max(events.maxLimbSpeed, Math.abs(state.limbs[id].angularVel));
      }
      state.prevPivotWorld[id] = computePivotWorldPos(
        state.bodyX,
        state.bodyY,
        state.bodyAngle,
        config.limbs[id],
        config
      );
      state.prevPivotVel[id] = { vx: 0, vy: 0 };
    }
    return events;
  }

  // Peluncuran loncat sangat tinggi (SPACE) sampai keluar layar lalu jatuh kembali
  if (pc?.superJumpTrigger && options.dragTarget !== 'body') {
    state.velY = PC_SUPER_JUMP_VELOCITY;
    state.isGrounded = false;
  }

  // Target pose tambahan dari kontrol PC (Q/W/E/A/S/D, U/O, Z/X, Jalan, Jongkok, Meloncat, Space)
  const limbPdTargets: Partial<Record<LimbId, { angle: number; stiffness: number; damping: number }>> =
    {};

  if (pc && options.dragTarget === null) {
    const lieSide = pc.lieSide ?? 0;
    const agile = Boolean(options.keeperAgileMode);
    const kStiff = agile ? 92 : 48;
    const kDamp = agile ? 13.5 : 11.5;

    const isRunningFast = agile && Math.abs(state.velX) > 0.48 && lieSide === 0 && !pc.crouch && pc.jumpElapsed === null;
    if ((pc.moveDir !== 0 || isRunningFast) && lieSide === 0) {
      if (agile) {
        // Langkah kaki bergantian menapak rumput secara realistis
        const w = pc.walkTime * 11.5;
        const leftSwing = Math.sin(w);
        const rightSwing = -leftSwing;
        limbPdTargets.tanganKiri = { angle: 0.36 + Math.cos(w) * 0.32, stiffness: 74, damping: 12.5 };
        limbPdTargets.tanganKanan = { angle: -0.36 + Math.cos(w) * 0.32, stiffness: 74, damping: 12.5 };
        limbPdTargets.kakiKiri = {
          angle: -0.1 - Math.max(0, leftSwing) * 0.42 + Math.max(0, rightSwing) * 0.14,
          stiffness: 84,
          damping: 13,
        };
        limbPdTargets.kakiKanan = {
          angle: 0.1 + Math.max(0, rightSwing) * 0.42 - Math.max(0, leftSwing) * 0.14,
          stiffness: 84,
          damping: 13,
        };
      } else {
        const w = pc.walkTime * 6.8;
        limbPdTargets.tanganKiri = { angle: 0.78 + Math.sin(w) * 0.36, stiffness: 42, damping: 11 };
        limbPdTargets.tanganKanan = { angle: -0.78 + Math.sin(w) * 0.36, stiffness: 42, damping: 11 };
        limbPdTargets.kakiKiri = { angle: 0.1 - Math.sin(w) * 0.44, stiffness: 48, damping: 11.5 };
        limbPdTargets.kakiKanan = { angle: -0.1 - Math.sin(w) * 0.44, stiffness: 48, damping: 11.5 };
      }
    }

    if (lieSide === -1) {
      // Z: Terbaring dengan kepala di sisi kiri layar, tangan kiri di samping kepala
      limbPdTargets.tanganKiri = { angle: -1.42, stiffness: 52, damping: 12.5 };
      limbPdTargets.tanganKanan = { angle: -1.1, stiffness: 46, damping: 12 };
      limbPdTargets.kakiKiri = { angle: 0.08, stiffness: 46, damping: 12 };
      limbPdTargets.kakiKanan = { angle: -0.08, stiffness: 46, damping: 12 };
    } else if (lieSide === 1) {
      // X: Terbaring dengan kepala di sisi kanan layar, tangan kanan di samping kepala
      limbPdTargets.tanganKanan = { angle: 1.42, stiffness: 52, damping: 12.5 };
      limbPdTargets.tanganKiri = { angle: 1.1, stiffness: 46, damping: 12 };
      limbPdTargets.kakiKiri = { angle: 0.08, stiffness: 46, damping: 12 };
      limbPdTargets.kakiKanan = { angle: -0.08, stiffness: 46, damping: 12 };
    } else if (pc.superJumpActive && !state.isGrounded) {
      // Pose roket/terbang saat meloncat sangat tinggi keluar layar
      limbPdTargets.tanganKiri = { angle: -0.95, stiffness: 54, damping: 12 };
      limbPdTargets.tanganKanan = { angle: 0.95, stiffness: 54, damping: 12 };
      limbPdTargets.kakiKiri = { angle: -0.22, stiffness: 44, damping: 11 };
      limbPdTargets.kakiKanan = { angle: 0.22, stiffness: 44, damping: 11 };
    } else if (pc.crouch) {
      if (pc.moveDir === 0) {
        limbPdTargets.tanganKiri = { angle: 0.58, stiffness: kStiff, damping: kDamp };
        limbPdTargets.tanganKanan = { angle: -0.58, stiffness: kStiff, damping: kDamp };
      }
      limbPdTargets.kakiKiri = { angle: -0.72, stiffness: kStiff, damping: kDamp };
      limbPdTargets.kakiKanan = { angle: 0.72, stiffness: kStiff, damping: kDamp };
    } else if (pc.jumpElapsed !== null) {
      const u = clamp(pc.jumpElapsed / PC_JUMP_DURATION, 0, 1);
      if (agile) {
        if (u < 0.14) {
          // Persiapan tekuk lutut menapak rumput sebelum menolak
          const prep = Math.sin((u / 0.14) * Math.PI);
          limbPdTargets.tanganKiri = { angle: 0.65 * prep, stiffness: 95, damping: 14 };
          limbPdTargets.tanganKanan = { angle: -0.65 * prep, stiffness: 95, damping: 14 };
          limbPdTargets.kakiKiri = { angle: -0.42 * prep, stiffness: 95, damping: 14 };
          limbPdTargets.kakiKanan = { angle: 0.42 * prep, stiffness: 95, damping: 14 };
        } else {
          const airU = (u - 0.14) / 0.86;
          const tuck = Math.sin(airU * Math.PI);
          limbPdTargets.tanganKiri = { angle: 0.7 - 1.75 * tuck, stiffness: 92, damping: 13.5 };
          limbPdTargets.tanganKanan = { angle: -0.7 + 1.75 * tuck, stiffness: 92, damping: 13.5 };
          limbPdTargets.kakiKiri = { angle: -0.44 * tuck, stiffness: 86, damping: 13 };
          limbPdTargets.kakiKanan = { angle: 0.44 * tuck, stiffness: 86, damping: 13 };
        }
      } else {
        const tuck = Math.sin(u * Math.PI);
        limbPdTargets.tanganKiri = { angle: 0.85 - 1.35 * tuck, stiffness: 44, damping: 11 };
        limbPdTargets.tanganKanan = { angle: -0.85 + 1.35 * tuck, stiffness: 44, damping: 11 };
        limbPdTargets.kakiKiri = { angle: -0.32 * tuck, stiffness: 44, damping: 11 };
        limbPdTargets.kakiKanan = { angle: 0.32 * tuck, stiffness: 44, damping: 11 };
      }
    }

    // Override per anggota tubuh untuk Q/W/E (tangan) & A/S/D (kaki) berdasar sudut pandang penonton
    const wantArmL = pc.raiseArmLeft || Boolean(pc.raiseBothArms);
    const wantArmR = pc.raiseArmRight || Boolean(pc.raiseBothArms);
    const wantLegL = pc.raiseLegLeft || Boolean(pc.raiseBothLegs);
    const wantLegR = pc.raiseLegRight || Boolean(pc.raiseBothLegs);
    const reachStiff = agile ? 112 : 64;
    const reachDamp = agile ? 15 : 13;

    if (pc.clampHands) {
      // Kedua tangan menekuk ke dalam membentuk tangkapan bola di depan dada
      limbPdTargets.tanganKiri = { angle: 0.52, stiffness: reachStiff, damping: reachDamp };
      limbPdTargets.tanganKanan = { angle: -0.52, stiffness: reachStiff, damping: reachDamp };
    } else {
      if (wantArmL) {
        limbPdTargets.tanganKiri = { angle: -1.02, stiffness: reachStiff, damping: reachDamp };
      }
      if (wantArmR) {
        limbPdTargets.tanganKanan = { angle: 1.02, stiffness: reachStiff, damping: reachDamp };
      }
    }
    if (wantLegL) {
      limbPdTargets.kakiKiri = { angle: -1.25, stiffness: reachStiff, damping: reachDamp };
    }
    if (wantLegR) {
      limbPdTargets.kakiKanan = { angle: 1.25, stiffness: reachStiff, damping: reachDamp };
    }
  }

  // Override pose ekspresif untuk gaya tangkapan bola, selebrasi konyol, & ekspresi kecewa
  const rp = options.reactionPose;
  if (rp && options.dragTarget === null) {
    const rStiff = rp.stiffness ?? 108;
    const rDamp = 14.5;
    if (rp.tanganKiri !== undefined) {
      limbPdTargets.tanganKiri = { angle: rp.tanganKiri, stiffness: rStiff, damping: rDamp };
    }
    if (rp.tanganKanan !== undefined) {
      limbPdTargets.tanganKanan = { angle: rp.tanganKanan, stiffness: rStiff, damping: rDamp };
    }
    if (rp.kakiKiri !== undefined) {
      limbPdTargets.kakiKiri = { angle: rp.kakiKiri, stiffness: rStiff, damping: rDamp };
    }
    if (rp.kakiKanan !== undefined) {
      limbPdTargets.kakiKanan = { angle: rp.kakiKanan, stiffness: rStiff, damping: rDamp };
    }
  }

  // Simulasi gravitasi nyata dengan sub-stepping + kontrol PC halus
  const subDt = dtTotal / SUBSTEPS;

  for (let step = 0; step < SUBSTEPS; step++) {
    // 1. Integrasi badan utama (jika tidak sedang di-drag)
    if (options.dragTarget !== 'body') {
      const moveDir = pc?.moveDir ?? 0;
      const lieSide = pc?.lieSide ?? 0;
      const leanDir = pc?.leanDir ?? 0;
      const isSuperJumping = Boolean(pc?.superJumpActive);
      const isJumping = !isSuperJumping && pc?.jumpElapsed != null;
      const isCrouching = !isSuperJumping && lieSide === 0 && Boolean(pc?.crouch);

      const activeBaseY = defaultBaseY + centerOffsetY;
      const agile = Boolean(options.keeperAgileMode);
      const poseOffsetY = rp?.bodyYOffset;

      const isSuperSpeed = Boolean(options.superSpeed || pc?.superSpeed);

      if (options.targetBodyY !== undefined && options.targetBodyY !== null) {
        const followY = 1 - Math.exp(-(isSuperSpeed ? 38 : 11) * subDt);
        const nextY = state.bodyY + (options.targetBodyY - state.bodyY) * followY;
        state.velY = (nextY - state.bodyY) / subDt;
        state.bodyY = nextY;
      } else if (rp?.hopVelocity !== undefined && rp.hopVelocity > 0) {
        // Meloncat-loncat berulang dengan gravitasi nyata (selalu kembali menginjak tanah)
        if (state.isGrounded && state.velY <= 0.25) {
          state.velY = rp.hopVelocity;
          state.isGrounded = false;
        }
        state.velY -= WORLD_GRAVITY * subDt;
        state.bodyY += state.velY * subDt;
      } else if (poseOffsetY !== undefined) {
        const targetPoseY = activeBaseY + poseOffsetY;
        const follow = 1 - Math.exp(-18 * subDt);
        const nextY = state.bodyY + (targetPoseY - state.bodyY) * follow;
        state.velY = (nextY - state.bodyY) / subDt;
        state.bodyY = nextY;
      } else if (isJumping && pc?.jumpElapsed != null) {
        const u = clamp(pc.jumpElapsed / PC_JUMP_DURATION, 0, 1);
        const maxDelta = Math.max(
          0.5,
          (pc.screenMaxJumpY ?? activeBaseY + 1.55) - activeBaseY
        );
        if (agile) {
          const prepEnd = isSuperSpeed ? 0.03 : 0.12;
          if (u < prepEnd) {
            // Tekuk lutut menapak rumput sebelum menolak ke atas
            const crouchY = activeBaseY - 0.14 * Math.sin((u / prepEnd) * Math.PI);
            const prepFollow = 1 - Math.exp(-(isSuperSpeed ? 36 : 22) * subDt);
            state.bodyY += (crouchY - state.bodyY) * prepFollow;
            state.velY = 0;
          } else {
            if (state.isGrounded && state.velY <= 1.0 && u < 0.35) {
              state.velY = isSuperSpeed ? 12.6 : 8.4;
              state.isGrounded = false;
            }
            state.velY -= WORLD_GRAVITY * subDt;
            state.bodyY += state.velY * subDt;
          }
        } else {
          const jumpOffset = Math.min(1.18, maxDelta) * Math.sin(u * Math.PI);
          const targetJumpY = activeBaseY + jumpOffset;
          const jumpFollow = 1 - Math.exp(-16 * subDt);
          const nextY = state.bodyY + (targetJumpY - state.bodyY) * jumpFollow;
          state.velY = (nextY - state.bodyY) / subDt;
          state.bodyY = nextY;
        }
      } else if (isCrouching) {
        const crouchY = activeBaseY - 0.36;
        const crouchFollow = 1 - Math.exp(-(isSuperSpeed ? 34 : agile ? 18 : 12) * subDt);
        const nextY = state.bodyY + (crouchY - state.bodyY) * crouchFollow;
        state.velY = (nextY - state.bodyY) / subDt;
        state.bodyY = nextY;
      } else if (
        centerPosition === 'top' &&
        autoCenterEnabled &&
        !isSuperJumping &&
        !isCrouching &&
        !isJumping
      ) {
        const centerAccelY =
          -CENTER_SPRING_STIFFNESS * (state.bodyY - anchorY) -
          CENTER_SPRING_DAMPING * state.velY;
        state.velY += centerAccelY * subDt;
        state.bodyY += state.velY * subDt;
      } else {
        state.velY -= WORLD_GRAVITY * subDt;
        state.bodyY += state.velY * subDt;
      }

      if (moveDir !== 0 && lieSide === 0) {
        // Berjalan/berlari lincah & tetap menapak tanah
        const atLeftEdge = state.bodyX <= -boundHalfWidth + 0.01 && moveDir < 0;
        const atRightEdge = state.bodyX >= boundHalfWidth - 0.01 && moveDir > 0;
        const maxSpeed = isSuperSpeed ? 24.0 : agile ? 4.95 : 2.35;
        const targetVx = atLeftEdge || atRightEdge ? 0 : moveDir * maxSpeed;
        const vxFollow = 1 - Math.exp(-(isSuperSpeed ? 48 : agile ? 16 : 8.5) * subDt);
        state.velX += (targetVx - state.velX) * vxFollow;
      } else if (autoCenterEnabled || hasExplicitTarget) {
        const stiff = isSuperSpeed
          ? CENTER_SPRING_STIFFNESS * 22.0
          : agile
            ? CENTER_SPRING_STIFFNESS * 2.5
            : CENTER_SPRING_STIFFNESS;
        const damp = isSuperSpeed
          ? CENTER_SPRING_DAMPING * 4.5
          : agile
            ? CENTER_SPRING_DAMPING * 1.55
            : CENTER_SPRING_DAMPING;
        const centerAccelX = -stiff * (state.bodyX - anchorX) - damp * state.velX;
        state.velX += centerAccelX * subDt;
      } else {
        state.velX += -2.4 * state.velX * subDt;
      }

      state.bodyX += state.velX * subDt;

      // Kemiringan badan: jika lockUpright aktif, kembalikan ke target pose berdiri/terbaring/reaksi
      const lockUpright = options.lockUpright ?? (!options.gravityEnabled ? false : true);
      if (lockUpright) {
        const walkLean =
          (moveDir !== 0 || (agile && Math.abs(state.velX) > 0.5)) && lieSide === 0
            ? -clamp(state.velX * 0.032, -0.18, 0.18)
            : 0;
        const crouchLean = isCrouching ? 0.14 : 0;
        const keyLean = leanDir === -1 ? 0.45 : leanDir === 1 ? -0.45 : 0;
        const lieAngle = lieSide === -1 ? Math.PI / 2 : lieSide === 1 ? -Math.PI / 2 : 0;
        const targetBodyAngle =
          rp?.bodyAngle !== undefined
            ? rp.bodyAngle
            : pc?.bodyAngleOverride != null
              ? pc.bodyAngleOverride
              : lieSide !== 0
                ? lieAngle
                : walkLean + crouchLean + keyLean;

        const isSalto = Boolean(rp?.allowUnwrappedAngle || pc?.allowUnwrappedAngle);
        const useDeepAngleSpring =
          rp?.bodyAngle !== undefined ||
          pc?.bodyAngleOverride != null ||
          lieSide !== 0 ||
          Math.abs(state.bodyAngle) > 0.65;
        const restoreStiff = isSalto ? 115.0 : useDeepAngleSpring ? 34.0 : BODY_RESTORE_STIFFNESS;
        const restoreDamp = isSalto ? 16.5 : useDeepAngleSpring ? 10.0 : BODY_RESTORE_DAMPING;

        const angleRestore =
          -restoreStiff * (state.bodyAngle - targetBodyAngle) -
          restoreDamp * state.velAngle;
        state.velAngle += angleRestore * subDt;
        const maxBodyAngle = isSalto ? Math.PI * 6 : Math.PI;
        state.bodyAngle = clamp(state.bodyAngle + state.velAngle * subDt, -maxBodyAngle, maxBodyAngle);
      } else {
        // Bebas diputar tanpa terkunci harus selalu berdiri
        state.velAngle += -2.5 * state.velAngle * subDt;
        state.bodyAngle = normalizeAngle(state.bodyAngle + state.velAngle * subDt);
      }

      // Batas kiri-kanan area layar agar wayang tidak keluar layar
      if (state.bodyX < -boundHalfWidth) {
        state.bodyX = -boundHalfWidth;
        if (state.velX < 0) state.velX = 0;
      } else if (state.bodyX > boundHalfWidth) {
        state.bodyX = boundHalfWidth;
        if (state.velX > 0) state.velX = 0;
      }
    }

    // 2. Kolisi lantai panggung (ground collision)
    const limbAngles = getLimbAngleRecord(state);
    const lowestY = computeLowestPuppetY(state.bodyY, state.bodyAngle, limbAngles, config);
    if (lowestY <= effectiveFloorY) {
      const penetration = effectiveFloorY - lowestY;
      state.bodyY += penetration;
      state.isGrounded = true;

      if (options.dragTarget !== 'body') {
        const suppressBounce = Boolean(
          pc?.crouch || pc?.jumpElapsed != null || (pc?.lieSide ?? 0) !== 0
        );
        if (!suppressBounce && state.velY < -0.6) {
          const impactSpeed = -state.velY;
          events.landedImpact = Math.max(events.landedImpact, impactSpeed);
          state.velY = impactSpeed * FLOOR_RESTITUTION;
          const kick = Math.min(impactSpeed * 0.65, 6.5);
          if (options.dragTarget !== 'tanganKiri' && !limbPdTargets.tanganKiri) {
            state.limbs.tanganKiri.angularVel -= kick;
          }
          if (options.dragTarget !== 'tanganKanan' && !limbPdTargets.tanganKanan) {
            state.limbs.tanganKanan.angularVel += kick;
          }
          if (options.dragTarget !== 'kakiKiri' && !limbPdTargets.kakiKiri) {
            state.limbs.kakiKiri.angularVel -= kick * 0.35;
          }
          if (options.dragTarget !== 'kakiKanan' && !limbPdTargets.kakiKanan) {
            state.limbs.kakiKanan.angularVel += kick * 0.35;
          }
          state.velAngle += Math.sin(state.bodyX * 3.1 + impactSpeed) * kick * 0.14;
        } else {
          state.velY = 0;
        }
      }
    } else {
      state.isGrounded = false;
    }

    // 3. Simulasi bandul gravitasi + pose spring kontrol PC + inersia tiap engsel
    for (const id of LIMB_IDS) {
      const limbCfg = config.limbs[id];
      const limbState = state.limbs[id];

      const pivotPos = computePivotWorldPos(
        state.bodyX,
        state.bodyY,
        state.bodyAngle,
        limbCfg,
        config
      );
      const prevPos = state.prevPivotWorld[id];
      const curVx = (pivotPos.x - prevPos.x) / subDt;
      const curVy = (pivotPos.y - prevPos.y) / subDt;
      const prevVel = state.prevPivotVel[id];

      const rawAx = (curVx - prevVel.vx) / subDt;
      const rawAy = (curVy - prevVel.vy) / subDt;
      const ax = clamp(rawAx, -38, 38);
      const ay = clamp(rawAy, -38, 38);

      state.prevPivotWorld[id] = pivotPos;
      state.prevPivotVel[id] = { vx: curVx, vy: curVy };

      if (options.dragTarget === id) {
        events.maxLimbSpeed = Math.max(events.maxLimbSpeed, Math.abs(limbState.angularVel));
        continue;
      }

      const pd = limbPdTargets[id];
      if (pd) {
        const angularAccel =
          pd.stiffness * (pd.angle - limbState.angle) - pd.damping * limbState.angularVel;
        limbState.angularVel += angularAccel * subDt;
        limbState.angularVel = clamp(limbState.angularVel, -20, 20);
        limbState.angle += limbState.angularVel * subDt;
      } else {
        const baseComAngle = Math.atan2(-limbCfg.comOffsetPx.y, limbCfg.comOffsetPx.x);
        const phiWorld = state.bodyAngle + limbState.angle + baseComAngle;

        const effectiveGravY = WORLD_GRAVITY + ay;
        const gravAndVertAccel = -effectiveGravY * Math.cos(phiWorld);
        const horizAccelTorque = ax * Math.sin(phiWorld);

        const angularAccel =
          (gravAndVertAccel + horizAccelTorque) / limbCfg.inertiaLength -
          limbCfg.damping * limbState.angularVel;

        limbState.angularVel += angularAccel * subDt;
        limbState.angularVel = clamp(limbState.angularVel, -24, 24);
        limbState.angle += limbState.angularVel * subDt;
      }

      events.maxLimbSpeed = Math.max(events.maxLimbSpeed, Math.abs(limbState.angularVel));

      if (limbState.angle < limbCfg.minAngle) {
        limbState.angle = limbCfg.minAngle;
        if (limbState.angularVel < 0) limbState.angularVel = -limbState.angularVel * 0.25;
      } else if (limbState.angle > limbCfg.maxAngle) {
        limbState.angle = limbCfg.maxAngle;
        if (limbState.angularVel > 0) limbState.angularVel = -limbState.angularVel * 0.25;
      }
    }
  }

  return events;
}

export function computeDraggedLimbAngle(
  pointerWorldX: number,
  pointerWorldY: number,
  pivotWorldX: number,
  pivotWorldY: number,
  grabAngleOffset: number,
  bodyAngle: number,
  minAngle: number,
  maxAngle: number
): number {
  const pointerAngle = Math.atan2(pointerWorldY - pivotWorldY, pointerWorldX - pivotWorldX);
  let targetLocal = pointerAngle - grabAngleOffset - bodyAngle;
  while (targetLocal > Math.PI) targetLocal -= Math.PI * 2;
  while (targetLocal < -Math.PI) targetLocal += Math.PI * 2;
  return clamp(targetLocal, minAngle, maxAngle);
}
