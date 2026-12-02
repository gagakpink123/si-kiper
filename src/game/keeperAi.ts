import { PC_JUMP_DURATION, type PcControlInput } from '../puppet/physics';
import {
  BALL_START_Z,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  GOAL_Z,
  GOALKEEPER_RIG_CONFIG,
  KEEPER_SCALE,
  KEEPER_Z,
  type BallState,
} from './ballPhysics';
import type { DifficultyLevel, KickParameters } from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export type KeeperStuntMode =
  | 'ground'
  | 'crossbar_walk'
  | 'crossbar_hang'
  | 'lie_ground'
  | 'lie_crossbar'
  | 'silly_antics'
  | 'salto_combo';

export const CROSSBAR_WALK_BODY_Y =
  GOALKEEPER_RIG_CONFIG.body.baseWorldY + (GOAL_HEIGHT - 0.02) / KEEPER_SCALE;
export const CROSSBAR_HANG_BODY_Y = GOAL_HEIGHT / KEEPER_SCALE - 0.85;
export const CROSSBAR_LIE_BODY_Y = (GOAL_HEIGHT + 0.36) / KEEPER_SCALE;

export interface KeeperAiDecision {
  targetBodyX: number | null;
  targetBodyY?: number | null;
  superSpeed?: boolean;
  stuntMode?: KeeperStuntMode;
  onCrossbar?: boolean;
  pcInput: PcControlInput;
}

export interface KeeperAiMemory {
  predictedX: number;
  predictedY: number;
  reacted: boolean;
  reactionDelayRemaining: number;
  jumpTriggered: boolean;
  jumpElapsed: number | null;
  diveBias: -1 | 0 | 1;
  stuntMode: KeeperStuntMode;
  stuntElapsed: number;
  lieSide: -1 | 1;
  anticsVariant: number;
  superSpeedActive: boolean;
  cornerSkill: boolean;
}

/**
 * Memilih perilaku penjagaan gawang secara acak sesuai probabilitas tepat:
 * - 50% berjalan / berlari kanan-kiri menjaga gawang ('ground')
 * - 10% bergelantungan di tiang atas gawang ('crossbar_hang')
 * - 10% berjalan di atas mistar gawang ('crossbar_walk')
 * - 10% tiduran di tanah (5%) atau di atas mistar gawang (5%) ('lie_ground' / 'lie_crossbar')
 * - 10% bertingkah tidak jelas ('silly_antics')
 * - 10% salto di tanah -> loncat ke atas mistar gawang -> salto di atas mistar gawang ('salto_combo')
 */
export function selectRandomGuardBehavior(
  roll = Math.random(),
  subRoll = Math.random()
): {
  stuntMode: KeeperStuntMode;
  lieSide: -1 | 1;
  anticsVariant: number;
} {
  const r = clamp(roll, 0, 0.999999);
  const sub = clamp(subRoll, 0, 0.999999);
  const lieSide: -1 | 1 = sub < 0.5 ? -1 : 1;
  const anticsVariant = Math.floor(sub * 4);

  if (r < 0.5) {
    return { stuntMode: 'ground', lieSide, anticsVariant };
  }
  if (r < 0.6) {
    return { stuntMode: 'crossbar_hang', lieSide, anticsVariant };
  }
  if (r < 0.7) {
    return { stuntMode: 'crossbar_walk', lieSide, anticsVariant };
  }
  if (r < 0.8) {
    return {
      stuntMode: sub < 0.5 ? 'lie_ground' : 'lie_crossbar',
      lieSide,
      anticsVariant,
    };
  }
  if (r < 0.9) {
    return { stuntMode: 'silly_antics', lieSide, anticsVariant };
  }
  return { stuntMode: 'salto_combo', lieSide, anticsVariant };
}

export function createKeeperAiMemory(
  _round = 1,
  _difficultyLevel = 3,
  _difficultyMode?: DifficultyLevel,
  randomRoll = Math.random(),
  subRoll = Math.random()
): KeeperAiMemory {
  const picked = selectRandomGuardBehavior(randomRoll, subRoll);

  return {
    predictedX: 0,
    predictedY: 1.2,
    reacted: false,
    reactionDelayRemaining: 0.25,
    jumpTriggered: false,
    jumpElapsed: null,
    diveBias: 0,
    stuntMode: picked.stuntMode,
    stuntElapsed: 0,
    lieSide: picked.lieSide,
    anticsVariant: picked.anticsVariant,
    superSpeedActive: false,
    cornerSkill: false,
  };
}

function easeInOutQuad(u: number): number {
  const t = clamp(u, 0, 1);
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Mengatur perilaku Kiper AI selama giliran pemain menendang.
 * Sebelum ditendang: menampilkan perilaku acak 50/10/10/10/10/10 tanpa flip karakter.
 * Saat bola meluncur di level sedang & sulit: refleks kecepatan super ke 4 sudut & sisi gawang.
 */
export function evaluateKeeperAi(
  memory: KeeperAiMemory,
  ball: BallState,
  currentBodyX: number,
  difficulty: number,
  idleTime: number,
  dt: number,
  screenHalfWidth = 6.45,
  difficultyMode?: DifficultyLevel
): KeeperAiDecision {
  const level = clamp(difficulty, 1, 6);
  const isInsaneLevel = difficultyMode
    ? difficultyMode === 'medium' || difficultyMode === 'hard'
    : level >= 3;
  const isHardMode = difficultyMode ? difficultyMode === 'hard' : level >= 4.5;

  // Saat bola belum ditendang: jalankan aksi acak sesuai distribusi probabilitas
  if (!ball.active || ball.vz >= 0) {
    memory.stuntElapsed += Math.max(0, dt);
    const st = memory.stuntElapsed;

    if (memory.stuntMode === 'crossbar_walk') {
      const walkX = Math.sin(idleTime * 1.55) * 3.85;
      return {
        targetBodyX: walkX,
        targetBodyY: CROSSBAR_WALK_BODY_Y,
        superSpeed: isInsaneLevel && st < 0.65,
        stuntMode: 'crossbar_walk',
        onCrossbar: true,
        pcInput: {
          moveDir: walkX > currentBodyX ? 1 : -1,
          crouch: false,
          jumpElapsed: null,
          superSpeed: isInsaneLevel && st < 0.65,
          raiseArmLeft: true,
          raiseArmRight: true,
          raiseBothArms: false,
          raiseLegLeft: false,
          raiseLegRight: false,
          leanDir: 0,
          walkTime: idleTime,
          screenHalfWidth,
        },
      };
    }

    if (memory.stuntMode === 'crossbar_hang') {
      const hangX = Math.sin(idleTime * 1.05) * 2.25;
      return {
        targetBodyX: hangX,
        targetBodyY: CROSSBAR_HANG_BODY_Y,
        superSpeed: isInsaneLevel && st < 0.65,
        stuntMode: 'crossbar_hang',
        onCrossbar: true,
        pcInput: {
          moveDir: 0,
          crouch: false,
          jumpElapsed: null,
          superSpeed: isInsaneLevel && st < 0.65,
          raiseArmLeft: true,
          raiseArmRight: true,
          raiseBothArms: true,
          raiseLegLeft: Math.sin(idleTime * 3.6) > 0.25,
          raiseLegRight: Math.cos(idleTime * 3.6) > 0.25,
          leanDir: Math.sin(idleTime * 2.5) > 0 ? 1 : -1,
          walkTime: idleTime,
          screenHalfWidth,
        },
      };
    }

    if (memory.stuntMode === 'lie_ground') {
      const slideX = Math.sin(idleTime * 0.75) * 1.1;
      return {
        targetBodyX: slideX,
        targetBodyY: null,
        superSpeed: false,
        stuntMode: 'lie_ground',
        onCrossbar: false,
        pcInput: {
          moveDir: 0,
          crouch: false,
          jumpElapsed: null,
          superSpeed: false,
          raiseArmLeft: Math.sin(idleTime * 4) > 0.3,
          raiseArmRight: Math.cos(idleTime * 4) > 0.3,
          raiseBothArms: false,
          raiseLegLeft: Math.sin(idleTime * 5.2) > 0.4,
          raiseLegRight: false,
          lieSide: memory.lieSide,
          leanDir: 0,
          walkTime: idleTime,
          screenHalfWidth,
        },
      };
    }

    if (memory.stuntMode === 'lie_crossbar') {
      const chillX = Math.sin(idleTime * 0.65) * 1.65;
      return {
        targetBodyX: chillX,
        targetBodyY: CROSSBAR_LIE_BODY_Y,
        superSpeed: isInsaneLevel && st < 0.6,
        stuntMode: 'lie_crossbar',
        onCrossbar: true,
        pcInput: {
          moveDir: 0,
          crouch: false,
          jumpElapsed: null,
          superSpeed: isInsaneLevel && st < 0.6,
          raiseArmLeft: true,
          raiseArmRight: false,
          raiseBothArms: false,
          raiseLegLeft: Math.sin(idleTime * 4.2) > 0.35,
          raiseLegRight: false,
          lieSide: memory.lieSide,
          leanDir: 0,
          walkTime: idleTime,
          screenHalfWidth,
        },
      };
    }

    if (memory.stuntMode === 'silly_antics') {
      // Tingkah tidak jelas yang kocak: goyang patah-patah, pose aneh, lambaian absurd
      const pace = 7.5;
      const swayX = Math.sin(idleTime * 2.6) * 2.1 + Math.cos(idleTime * 6.8) * 0.35;
      const goofyBeat = Math.sin(idleTime * pace);
      const liftLeft = goofyBeat > 0.2;
      const liftRight = goofyBeat < -0.2;
      const doSquat = Math.sin(idleTime * 4.5) > 0.65;
      return {
        targetBodyX: swayX,
        targetBodyY: doSquat ? null : GOALKEEPER_RIG_CONFIG.body.baseWorldY + Math.abs(Math.sin(idleTime * 5.5)) * 0.45,
        superSpeed: false,
        stuntMode: 'silly_antics',
        onCrossbar: false,
        pcInput: {
          moveDir: swayX > currentBodyX ? 1 : -1,
          crouch: doSquat,
          jumpElapsed: null,
          superSpeed: false,
          raiseArmLeft: Math.sin(idleTime * 10.5) > -0.2,
          raiseArmRight: Math.cos(idleTime * 11.2) > -0.2,
          raiseBothArms: Math.sin(idleTime * 3.8) > 0.72,
          raiseLegLeft: liftLeft,
          raiseLegRight: liftRight,
          leanDir: Math.sin(idleTime * 6.2) > 0.25 ? 1 : Math.sin(idleTime * 6.2) < -0.25 ? -1 : 0,
          walkTime: idleTime * 1.4,
          screenHalfWidth,
        },
      };
    }

    if (memory.stuntMode === 'salto_combo') {
      // Fase 1 (0.00 - 0.80s): Salto di tanah
      if (st < 0.8) {
        const u = st / 0.8;
        const arc = 4 * u * (1 - u);
        const angle = -easeInOutQuad(u) * Math.PI * 2;
        return {
          targetBodyX: Math.sin(u * Math.PI) * 0.65,
          targetBodyY: GOALKEEPER_RIG_CONFIG.body.baseWorldY + arc * 1.55,
          superSpeed: true,
          stuntMode: 'salto_combo',
          onCrossbar: false,
          pcInput: {
            moveDir: 0,
            crouch: false,
            jumpElapsed: null,
            superSpeed: true,
            raiseArmLeft: true,
            raiseArmRight: true,
            raiseBothArms: false,
            raiseLegLeft: true,
            raiseLegRight: true,
            raiseBothLegs: true,
            bodyAngleOverride: angle,
            allowUnwrappedAngle: true,
            walkTime: idleTime,
            screenHalfWidth,
          },
        };
      }
      // Fase 2 (0.80 - 1.35s): Melompat tinggi ke atas mistar gawang
      if (st < 1.35) {
        const u = (st - 0.8) / 0.55;
        const jumpY =
          GOALKEEPER_RIG_CONFIG.body.baseWorldY +
          (CROSSBAR_WALK_BODY_Y - GOALKEEPER_RIG_CONFIG.body.baseWorldY) * easeInOutQuad(u);
        return {
          targetBodyX: 0,
          targetBodyY: jumpY,
          superSpeed: true,
          stuntMode: 'salto_combo',
          onCrossbar: u > 0.65,
          pcInput: {
            moveDir: 0,
            crouch: false,
            jumpElapsed: null,
            superSpeed: true,
            raiseArmLeft: true,
            raiseArmRight: true,
            raiseBothArms: true,
            raiseLegLeft: false,
            raiseLegRight: false,
            bodyAngleOverride: 0,
            allowUnwrappedAngle: false,
            walkTime: idleTime,
            screenHalfWidth,
          },
        };
      }
      // Fase 3 (1.35 - 2.15s): Salto di atas mistar gawang
      if (st < 2.15) {
        const u = (st - 1.35) / 0.8;
        const arc = 4 * u * (1 - u);
        const angle = -easeInOutQuad(u) * Math.PI * 2;
        return {
          targetBodyX: Math.sin(u * Math.PI) * 0.9,
          targetBodyY: CROSSBAR_WALK_BODY_Y + arc * 1.35,
          superSpeed: true,
          stuntMode: 'salto_combo',
          onCrossbar: true,
          pcInput: {
            moveDir: 0,
            crouch: false,
            jumpElapsed: null,
            superSpeed: true,
            raiseArmLeft: true,
            raiseArmRight: true,
            raiseBothArms: false,
            raiseLegLeft: true,
            raiseLegRight: true,
            raiseBothLegs: true,
            bodyAngleOverride: angle,
            allowUnwrappedAngle: true,
            walkTime: idleTime,
            screenHalfWidth,
          },
        };
      }
      // Fase 4 (2.15s+): Berdiri gagah berjalan di atas mistar gawang menunggu tendangan
      const walkX = Math.sin((st - 2.15) * 1.6) * 3.1;
      return {
        targetBodyX: walkX,
        targetBodyY: CROSSBAR_WALK_BODY_Y,
        superSpeed: false,
        stuntMode: 'salto_combo',
        onCrossbar: true,
        pcInput: {
          moveDir: walkX > currentBodyX ? 1 : -1,
          crouch: false,
          jumpElapsed: null,
          superSpeed: false,
          raiseArmLeft: true,
          raiseArmRight: true,
          raiseBothArms: false,
          raiseLegLeft: false,
          raiseLegRight: false,
          bodyAngleOverride: 0,
          allowUnwrappedAngle: false,
          walkTime: idleTime,
          screenHalfWidth,
        },
      };
    }

    // Default 50%: berjalan atau berlari kanan-kiri menjaga gawang
    const patrolFreq = isInsaneLevel ? 2.8 : 1.7 + level * 0.16;
    const patrolAmp = isInsaneLevel ? 3.55 : 1.6 + level * 0.25;
    const targetPatrolX = Math.sin(idleTime * patrolFreq) * patrolAmp;
    const moveDir: -1 | 0 | 1 =
      Math.abs(targetPatrolX - currentBodyX) > 0.15
        ? targetPatrolX > currentBodyX
          ? 1
          : -1
        : 0;
    return {
      targetBodyX: targetPatrolX,
      superSpeed: isInsaneLevel && Math.abs(targetPatrolX - currentBodyX) > 1.2,
      stuntMode: 'ground',
      onCrossbar: false,
      pcInput: {
        moveDir,
        crouch: false,
        jumpElapsed: null,
        superSpeed: isInsaneLevel && Math.abs(targetPatrolX - currentBodyX) > 1.2,
        raiseArmLeft: true,
        raiseArmRight: true,
        raiseBothArms: false,
        raiseLegLeft: false,
        raiseLegRight: false,
        leanDir: 0,
        walkTime: idleTime * (isInsaneLevel ? 1.45 : 1.0),
        screenHalfWidth,
      },
    };
  }

  // Hitung estimasi waktu tiba di bidang kiper
  const distToKeeper = Math.max(0.05, ball.z - KEEPER_Z);
  const speedZ = Math.max(2.0, -ball.vz);
  const tArrive = distToKeeper / speedZ;

  const reactionTimeForLevel = isHardMode
    ? 0.015
    : isInsaneLevel
      ? 0.035
      : Math.max(0.08, 0.28 - (level - 1) * 0.045);

  if (!memory.reacted) {
    memory.reactionDelayRemaining = Math.min(memory.reactionDelayRemaining, reactionTimeForLevel) - dt;
    if (memory.reactionDelayRemaining <= 0) {
      memory.reacted = true;
      const curveAwareness = isInsaneLevel
        ? isHardMode
          ? 0.99
          : 0.92
        : clamp(0.25 + (level - 1) * 0.15, 0.25, 0.85);
      const rawPredX =
        ball.x + ball.vx * tArrive + 0.5 * ball.curveAccelX * tArrive * tArrive * curveAwareness;
      const rawPredY = ball.y + ball.vy * tArrive - 0.5 * 9.8 * tArrive * tArrive;

      const errorMargin = isHardMode
        ? 0.03
        : isInsaneLevel
          ? 0.07
          : Math.max(0.14, 0.68 - (level - 1) * 0.11);
      const pseudoNoise = Math.sin(ball.vx * 7.3 + ball.vy * 3.1) * errorMargin;

      memory.predictedX = clamp(
        rawPredX + pseudoNoise,
        -GOAL_HALF_WIDTH - 0.12,
        GOAL_HALF_WIDTH + 0.12
      );
      memory.predictedY = clamp(rawPredY, 0.3, GOAL_HEIGHT - 0.12);
      memory.diveBias = memory.predictedX > 0.2 ? 1 : memory.predictedX < -0.2 ? -1 : 0;

      const isTopCorner =
        memory.predictedY >= 1.5 && Math.abs(memory.predictedX) >= GOAL_HALF_WIDTH - 1.45;
      const isBottomCorner =
        memory.predictedY <= 1.1 && Math.abs(memory.predictedX) >= GOAL_HALF_WIDTH - 1.45;
      const isEdgeShot = Math.abs(memory.predictedX) >= GOAL_HALF_WIDTH - 1.25;

      if (isInsaneLevel && (isTopCorner || isBottomCorner || isEdgeShot || isHardMode)) {
        memory.superSpeedActive = true;
        memory.cornerSkill = true;
      }
    } else {
      return {
        targetBodyX: currentBodyX,
        targetBodyY:
          memory.stuntMode === 'crossbar_walk'
            ? CROSSBAR_WALK_BODY_Y
            : memory.stuntMode === 'crossbar_hang'
              ? CROSSBAR_HANG_BODY_Y
              : memory.stuntMode === 'lie_crossbar'
                ? CROSSBAR_LIE_BODY_Y
                : null,
        superSpeed: false,
        stuntMode: memory.stuntMode,
        onCrossbar:
          memory.stuntMode === 'crossbar_walk' ||
          memory.stuntMode === 'crossbar_hang' ||
          memory.stuntMode === 'lie_crossbar',
        pcInput: {
          moveDir: 0,
          crouch: memory.stuntMode === 'ground',
          jumpElapsed: null,
          superSpeed: false,
          raiseArmLeft: true,
          raiseArmRight: true,
          raiseLegLeft: false,
          raiseLegRight: false,
          lieSide: 0,
          bodyAngleOverride: 0,
          walkTime: idleTime,
          screenHalfWidth,
        },
      };
    }
  }

  const isCornerOrEdge =
    Math.abs(memory.predictedX) >= GOAL_HALF_WIDTH - 1.4 ||
    memory.predictedY >= 1.55 ||
    memory.predictedY <= 0.95;

  const activateSuperSpeed = isInsaneLevel && (memory.superSpeedActive || isCornerOrEdge || isHardMode);

  let targetBodyY: number | null = null;
  const wasHigh =
    memory.stuntMode === 'crossbar_walk' ||
    memory.stuntMode === 'crossbar_hang' ||
    memory.stuntMode === 'lie_crossbar' ||
    memory.stuntMode === 'salto_combo';

  if (wasHigh) {
    if (memory.predictedY >= 1.55) {
      targetBodyY = clamp(memory.predictedY / KEEPER_SCALE + 0.15, 2.55, 3.85);
    } else {
      targetBodyY = GOALKEEPER_RIG_CONFIG.body.baseWorldY;
      memory.stuntMode = 'ground';
    }
  } else if (activateSuperSpeed && memory.predictedY >= 1.5) {
    targetBodyY = clamp(memory.predictedY / KEEPER_SCALE - 0.1, 2.6, 3.85);
  }

  const desiredRigX = clamp(memory.predictedX / KEEPER_SCALE, -screenHalfWidth, screenHalfWidth);
  const dxRig = desiredRigX - currentBodyX;

  let moveDir: -1 | 0 | 1 = 0;
  if (Math.abs(dxRig) > 0.08) {
    moveDir = dxRig > 0 ? 1 : -1;
  }

  const needHighReach = memory.predictedY > 1.55 || (isInsaneLevel && memory.predictedY > 1.38);
  if (needHighReach && !memory.jumpTriggered && targetBodyY === null) {
    memory.jumpTriggered = true;
    memory.jumpElapsed = 0;
  } else if (memory.jumpElapsed !== null) {
    memory.jumpElapsed += dt * (activateSuperSpeed ? 1.6 : 1.0);
    if (memory.jumpElapsed >= PC_JUMP_DURATION) {
      memory.jumpElapsed = null;
    }
  }

  const needCrouch = memory.predictedY < 0.82 && Math.abs(dxRig) < 1.3 && targetBodyY === null;
  const reachLeft = memory.predictedX < currentBodyX * KEEPER_SCALE - 0.08 || needHighReach;
  const reachRight = memory.predictedX > currentBodyX * KEEPER_SCALE + 0.08 || needHighReach;

  return {
    targetBodyX: desiredRigX,
    targetBodyY,
    superSpeed: activateSuperSpeed,
    stuntMode: memory.stuntMode,
    onCrossbar: false,
    pcInput: {
      moveDir,
      crouch: needCrouch,
      jumpElapsed: memory.jumpElapsed,
      superSpeed: activateSuperSpeed,
      raiseArmLeft: reachLeft,
      raiseArmRight: reachRight,
      raiseBothArms: needHighReach || targetBodyY !== null,
      raiseLegLeft: memory.predictedY < 0.95 && moveDir < 0,
      raiseLegRight: memory.predictedY < 0.95 && moveDir > 0,
      lieSide: 0,
      bodyAngleOverride: 0,
      leanDir: moveDir,
      walkTime: idleTime,
      screenHalfWidth,
    },
  };
}

/**
 * Menghasilkan parameter tendangan AI Penendang untuk Mode Kiper & Mode Bergantian.
 */
export function generateAiKickParameters(
  effectiveLevel: number,
  seed = Math.random()
): KickParameters {
  const level = clamp(effectiveLevel, 1, 6.5);
  const laneOptions =
    level >= 4.5
      ? [-3.1, -2.25, -0.75, 0.85, 2.35, 3.15]
      : [-2.65, -1.7, -0.45, 0.55, 1.75, 2.68];
  const idx = Math.floor(seed * laneOptions.length) % laneOptions.length;
  const jitterX = Math.sin(seed * 91.7) * 0.42;
  const targetX = clamp(laneOptions[idx] + jitterX, -GOAL_HALF_WIDTH + 0.45, GOAL_HALF_WIDTH - 0.45);

  const heightRoll = (seed * 17.3) % 1;
  const targetY = clamp(0.42 + heightRoll * (1.55 + level * 0.16), 0.38, GOAL_HEIGHT - 0.38);

  const power = clamp(0.42 + level * 0.085 + ((seed * 31.1) % 0.16), 0.4, 0.96);
  const curveMag = level >= 2 ? ((seed * 47.9) % 1) * (0.5 + level * 0.08) - (0.25 + level * 0.04) : 0;

  return {
    targetX,
    targetY,
    power,
    curve: clamp(curveMag, -0.9, 0.9),
  };
}

/**
 * Menghitung target posisi & aksi kiper Wayang dari posisi pointer/sentuhan di area gawang.
 */
export function computePlayerKeeperPointerIntent(
  worldX: number,
  worldY: number,
  currentRigBodyX: number,
  screenHalfWidth = 6.15
): {
  targetBodyX: number;
  raiseArmLeft: boolean;
  raiseArmRight: boolean;
  raiseLegLeft: boolean;
  raiseLegRight: boolean;
  wantJump: boolean;
  wantCrouch: boolean;
  leanDir: -1 | 0 | 1;
} {
  const targetBodyX = clamp(worldX / KEEPER_SCALE, -screenHalfWidth, screenHalfWidth);
  const keeperWorldX = currentRigBodyX * KEEPER_SCALE;
  const dx = worldX - keeperWorldX;

  return {
    targetBodyX,
    raiseArmLeft: dx < -0.2 || worldY > 1.75,
    raiseArmRight: dx > 0.2 || worldY > 1.75,
    raiseLegLeft: dx < -0.35 && worldY < 1.15,
    raiseLegRight: dx > 0.35 && worldY < 1.15,
    wantJump: worldY > 1.98,
    wantCrouch: worldY < 0.78,
    leanDir: dx > 0.45 ? 1 : dx < -0.45 ? -1 : 0,
  };
}

export function getBallDistanceToGoal(ballZ: number): number {
  return clamp((BALL_START_Z - ballZ) / (BALL_START_Z - GOAL_Z), 0, 1);
}
