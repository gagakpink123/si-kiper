import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BALL_RADIUS,
  BALL_START_Z,
  CELEBRATE_VARIANT_COUNT,
  computeCatchKeeperPose,
  computeEmotionKeeperPose,
  createInitialBallState,
  DISAPPOINTED_VARIANT_COUNT,
  GOAL_DEPTH,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  GOAL_WIDTH,
  GOAL_Z,
  GOALKEEPER_RIG_CONFIG,
  KEEPER_SCALE,
  KEEPER_Z,
  launchBall,
  POST_RADIUS,
  releaseCaughtBall,
  resetBallState,
  sampleAimTrajectory,
  stepBallPhysics,
  type BallState,
} from '../game/ballPhysics';
import {
  computeKeeperOrbitFullShot,
  CUTAWAY_ENTER_MS,
  CUTAWAY_EXIT_MS,
  CUTAWAY_HOLD_MS,
  CUTAWAY_TOTAL_MS,
  evaluateCutawayTimeline,
  shouldTriggerParadeHitCutaway,
} from '../game/cinematicCamera';
import {
  computePlayerKeeperPointerIntent,
  createKeeperAiMemory,
  CROSSBAR_HANG_BODY_Y,
  CROSSBAR_LIE_BODY_Y,
  CROSSBAR_WALK_BODY_Y,
  evaluateKeeperAi,
  generateAiKickParameters,
  type KeeperAiMemory,
} from '../game/keeperAi';
import { penaltyAudio } from '../game/penaltyAudio';
import { getEffectiveAiLevel } from '../game/rules';
import type {
  DifficultyLevel,
  GameScreenState,
  KeeperEmotion,
  KickOutcome,
  KickParameters,
  RoundPhase,
  TurnRole,
} from '../game/types';
import { getContactShadowTexture } from '../puppet/paperCutout';
import {
  createInitialPhysicsState,
  PC_JUMP_DURATION,
  resetPhysicsState,
  stepPuppetPhysics,
  type KeeperPoseOverride,
  type PcControlInput,
  type PuppetPhysicsState,
} from '../puppet/physics';
import {
  computeBodyJointLocalPos,
  computeLimbMeshOffset,
  LIMB_IDS,
  type LimbId,
} from '../puppet/rigConfig';
import { createComicMoodTextures } from '../stage/comicTextures';
import {
  createGoalNetTexture,
  createKawaiiBallTexture,
  createPitchGrassTexture,
  createStadiumBoardTexture,
} from '../stage/kawaiiTextures';
import { scheduleAfterDraw } from '../stage/softwareWebgl';
import { hitTestSoundHoregConvoy } from '../stage/urbanParallax';
import type { ParallaxCameraOffset } from './KawaiiStadiumBackdrop';
import { ArticulatedArmMesh } from './ArticulatedArmMesh';
import { PaperPartMesh } from './PaperPartMesh';

export interface PenaltyCanvasProps {
  screen: GameScreenState;
  phase: RoundPhase;
  turnRole: TurnRole;
  round: number;
  aiDifficulty: number;
  difficulty: DifficultyLevel;
  lastOutcome: KickOutcome | null;
  isSoftwareGl: boolean;
  activeVirtualKeys: ReadonlyArray<string>;
  parallaxOffsetRef: React.MutableRefObject<ParallaxCameraOffset>;
  onStartAiming: () => void;
  onLaunchKick: () => void;
  onOutcome: (outcome: KickOutcome) => void;
  onParadeCutaway?: (totalDurationMs: number) => void;
  onAiCountdownChange?: (label: string | null) => void;
}

const AIM_DOT_COUNT = 16;
const SPEED_STREAK_COUNT = 4;
const KEEPER_SPEED_LINE_COUNT = 3;
const POST_SPARK_COUNT = 4;
const CATCH_BURST_COUNT = 4;
const COMIC_SPARKLE_COUNT = 2;
const PLAYER_SALTO_DURATION = 0.68;

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _hit = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _headProjVec = new THREE.Vector3();
const _goalPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -GOAL_Z);
const _keeperPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -KEEPER_Z);
const _upVec = new THREE.Vector3(0, 1, 0);
const _velDir = new THREE.Vector3();
const _streakQuat = new THREE.Quaternion();

const KEEPER_KEY_CODES = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'KeyJ',
  'KeyL',
  'KeyI',
  'KeyK',
  'KeyQ',
  'KeyW',
  'KeyE',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyU',
  'KeyO',
  'KeyC',
  'KeyR',
  'KeyZ',
  'KeyF',
  'Space',
]);

function pickRandomVariant(count: number, previous: number): number {
  if (count <= 1) return 0;
  let next = Math.floor(Math.random() * count);
  if (next === previous) {
    next = (next + 1 + Math.floor(Math.random() * (count - 1))) % count;
  }
  return next;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getAimPowerColor(power: number): string {
  if (power < 0.48) return '#22C55E';
  if (power < 0.78) return '#F59E0B';
  return '#FB7185';
}

function ReactiveGoalAssembly({
  ballRef,
  maxAnisotropy,
}: {
  ballRef: React.MutableRefObject<BallState>;
  maxAnisotropy: number;
}) {
  const netTex = useMemo(() => createGoalNetTexture(maxAnisotropy), [maxAnisotropy]);

  const backGeoRef = useRef<THREE.PlaneGeometry | null>(null);
  const backOrigRef = useRef<Float32Array | null>(null);
  const topGeoRef = useRef<THREE.PlaneGeometry | null>(null);
  const topOrigRef = useRef<Float32Array | null>(null);

  useEffect(() => {
    if (backGeoRef.current) {
      const pos = backGeoRef.current.attributes.position.array as Float32Array;
      backOrigRef.current = new Float32Array(pos);
    }
    if (topGeoRef.current) {
      const pos = topGeoRef.current.attributes.position.array as Float32Array;
      topOrigRef.current = new Float32Array(pos);
    }
    return () => {
      netTex.dispose();
    };
  }, [netTex]);

  useFrame(({ clock }) => {
    const ball = ballRef.current;
    const strength = ball.netRippleStrength;
    const t = clock.getElapsedTime();

    if (backGeoRef.current && backOrigRef.current) {
      const attr = backGeoRef.current.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const orig = backOrigRef.current;
      let dirty = false;

      for (let i = 0; i < attr.count; i++) {
        const ox = orig[i * 3];
        const oy = orig[i * 3 + 1];
        const oz = orig[i * 3 + 2];

        if (strength > 0.005) {
          const dx = ox - ball.netImpactX;
          const dy = oy - (ball.netImpactY - GOAL_HEIGHT * 0.5);
          const dist = Math.hypot(dx, dy);
          const bulge = Math.exp(-dist * dist * 0.42) * strength * 0.65;
          const wave = Math.sin(dist * 4.2 - t * 20) * Math.exp(-dist * 0.55) * strength * 0.14;
          arr[i * 3 + 2] = oz - (bulge + wave);
          dirty = true;
        } else if (Math.abs(arr[i * 3 + 2] - oz) > 0.001) {
          arr[i * 3 + 2] = oz;
          dirty = true;
        }
      }
      if (dirty) {
        attr.needsUpdate = true;
      }
    }

    if (topGeoRef.current && topOrigRef.current) {
      const attr = topGeoRef.current.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const orig = topOrigRef.current;
      let dirty = false;

      for (let i = 0; i < attr.count; i++) {
        const ox = orig[i * 3];
        const oy = orig[i * 3 + 1];
        const oz = orig[i * 3 + 2];
        if (strength > 0.005) {
          const dist = Math.hypot(ox - ball.netImpactX, oy);
          const lift = Math.exp(-dist * 0.7) * Math.sin(t * 18 - dist * 3) * strength * 0.14;
          arr[i * 3 + 2] = oz + lift;
          dirty = true;
        } else if (Math.abs(arr[i * 3 + 2] - oz) > 0.001) {
          arr[i * 3 + 2] = oz;
          dirty = true;
        }
      }
      if (dirty) {
        attr.needsUpdate = true;
      }
    }
  });

  const postThickness = 0.19;
  const postOutline = 0.24;
  const outlineColor = '#0F172A';
  const postColor = '#FFFFFF';
  const bracketColor = '#FACC15'; // Plat siku sudut kuning mentega khas neobrutalism
  const frameColor = '#F8FAFC'; // Strut rangka belakang putih bersih

  // Sudut & panjang strut diagonal gawang flat design
  const diagLen = Math.hypot(GOAL_HEIGHT, GOAL_DEPTH);
  const diagPitch = Math.atan2(GOAL_DEPTH, GOAL_HEIGHT);

  return (
    <group>
      {/* Bayangan Datar 2D Hijau Tua (#15803D) di Bawah Rangka Gawang */}
      <mesh
        position={[-GOAL_HALF_WIDTH, 0.012, GOAL_Z - GOAL_DEPTH / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={1}
      >
        <planeGeometry args={[0.34, GOAL_DEPTH + 0.3]} />
        <meshBasicMaterial
          color="#15803D"
          transparent
          opacity={0.38}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh
        position={[GOAL_HALF_WIDTH, 0.012, GOAL_Z - GOAL_DEPTH / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={1}
      >
        <planeGeometry args={[0.34, GOAL_DEPTH + 0.3]} />
        <meshBasicMaterial
          color="#15803D"
          transparent
          opacity={0.38}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh
        position={[0, 0.012, GOAL_Z - GOAL_DEPTH]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={1}
      >
        <planeGeometry args={[GOAL_WIDTH + 0.34, 0.3]} />
        <meshBasicMaterial
          color="#15803D"
          transparent
          opacity={0.38}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Tiang Kiri Flat Design + Outline Tinta #0F172A */}
      <group position={[-GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, GOAL_Z]}>
        {/* Badan Tiang Kotak Flat Putih */}
        <mesh>
          <boxGeometry args={[postThickness, GOAL_HEIGHT, postThickness]} />
          <meshBasicMaterial color={postColor} toneMapped={false} />
        </mesh>
        {/* Outline Tinta Hitam Tebal */}
        <mesh>
          <boxGeometry args={[postOutline, GOAL_HEIGHT + 0.04, postOutline]} />
          <meshBasicMaterial color={outlineColor} side={THREE.BackSide} toneMapped={false} />
        </mesh>
        {/* Strip Aksen Cel-shading di Sisi Kiri Tiang */}
        <mesh position={[-postThickness / 2 + 0.015, 0, postThickness / 2 + 0.005]}>
          <planeGeometry args={[0.03, GOAL_HEIGHT]} />
          <meshBasicMaterial color="#E2E8F0" toneMapped={false} />
        </mesh>
        {/* Dudukan Kaki Tiang Flat Hitam */}
        <mesh position={[0, -GOAL_HEIGHT / 2 + 0.04, 0]}>
          <boxGeometry args={[0.26, 0.08, 0.26]} />
          <meshBasicMaterial color={outlineColor} toneMapped={false} />
        </mesh>
      </group>

      {/* Tiang Kanan Flat Design + Outline Tinta #0F172A */}
      <group position={[GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, GOAL_Z]}>
        {/* Badan Tiang Kotak Flat Putih */}
        <mesh>
          <boxGeometry args={[postThickness, GOAL_HEIGHT, postThickness]} />
          <meshBasicMaterial color={postColor} toneMapped={false} />
        </mesh>
        {/* Outline Tinta Hitam Tebal */}
        <mesh>
          <boxGeometry args={[postOutline, GOAL_HEIGHT + 0.04, postOutline]} />
          <meshBasicMaterial color={outlineColor} side={THREE.BackSide} toneMapped={false} />
        </mesh>
        {/* Strip Aksen Cel-shading di Sisi Kiri Tiang */}
        <mesh position={[-postThickness / 2 + 0.015, 0, postThickness / 2 + 0.005]}>
          <planeGeometry args={[0.03, GOAL_HEIGHT]} />
          <meshBasicMaterial color="#E2E8F0" toneMapped={false} />
        </mesh>
        {/* Dudukan Kaki Tiang Flat Hitam */}
        <mesh position={[0, -GOAL_HEIGHT / 2 + 0.04, 0]}>
          <boxGeometry args={[0.26, 0.08, 0.26]} />
          <meshBasicMaterial color={outlineColor} toneMapped={false} />
        </mesh>
      </group>

      {/* Mistar Atas Flat Design + Outline Tinta #0F172A */}
      <group position={[0, GOAL_HEIGHT, GOAL_Z]}>
        <mesh>
          <boxGeometry args={[GOAL_WIDTH + postThickness, postThickness, postThickness]} />
          <meshBasicMaterial color={postColor} toneMapped={false} />
        </mesh>
        <mesh>
          <boxGeometry args={[GOAL_WIDTH + postOutline, postOutline, postOutline]} />
          <meshBasicMaterial color={outlineColor} side={THREE.BackSide} toneMapped={false} />
        </mesh>
        {/* Strip Aksen Cel-shading Bawah Mistar */}
        <mesh position={[0, -postThickness / 2 + 0.015, postThickness / 2 + 0.005]}>
          <planeGeometry args={[GOAL_WIDTH, 0.03]} />
          <meshBasicMaterial color="#E2E8F0" toneMapped={false} />
        </mesh>
      </group>

      {/* Plat Penguat Sudut (Corner Brackets) Flat Neobrutalist Kuning #FACC15 */}
      {[-GOAL_HALF_WIDTH, GOAL_HALF_WIDTH].map((cx) => (
        <group key={`bracket-${cx}`} position={[cx, GOAL_HEIGHT, GOAL_Z + 0.005]}>
          <mesh>
            <boxGeometry args={[0.28, 0.28, 0.21]} />
            <meshBasicMaterial color={bracketColor} toneMapped={false} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.32, 0.32, 0.23]} />
            <meshBasicMaterial color={outlineColor} side={THREE.BackSide} toneMapped={false} />
          </mesh>
          {/* Baut Hiasan Sudut */}
          {[-0.08, 0.08].map((dx) =>
            [-0.08, 0.08].map((dy) => (
              <mesh key={`${dx}-${dy}`} position={[dx, dy, 0.11]}>
                <circleGeometry args={[0.02, 8]} />
                <meshBasicMaterial color={outlineColor} toneMapped={false} />
              </mesh>
            ))
          )}
        </group>
      ))}

      {/* Rangka Penyangga Belakang Gaya Flat Design Vector */}
      {/* Rel Tanah Kiri & Kanan */}
      <group position={[-GOAL_HALF_WIDTH, 0.04, GOAL_Z - GOAL_DEPTH / 2]}>
        <mesh>
          <boxGeometry args={[0.09, 0.08, GOAL_DEPTH]} />
          <meshBasicMaterial color={frameColor} toneMapped={false} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.12, 0.11, GOAL_DEPTH + 0.04]} />
          <meshBasicMaterial color={outlineColor} side={THREE.BackSide} toneMapped={false} />
        </mesh>
      </group>
      <group position={[GOAL_HALF_WIDTH, 0.04, GOAL_Z - GOAL_DEPTH / 2]}>
        <mesh>
          <boxGeometry args={[0.09, 0.08, GOAL_DEPTH]} />
          <meshBasicMaterial color={frameColor} toneMapped={false} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.12, 0.11, GOAL_DEPTH + 0.04]} />
          <meshBasicMaterial color={outlineColor} side={THREE.BackSide} toneMapped={false} />
        </mesh>
      </group>

      {/* Palang Tanah Belakang */}
      <group position={[0, 0.04, GOAL_Z - GOAL_DEPTH]}>
        <mesh>
          <boxGeometry args={[GOAL_WIDTH + 0.12, 0.08, 0.09]} />
          <meshBasicMaterial color={frameColor} toneMapped={false} />
        </mesh>
        <mesh>
          <boxGeometry args={[GOAL_WIDTH + 0.16, 0.11, 0.12]} />
          <meshBasicMaterial color={outlineColor} side={THREE.BackSide} toneMapped={false} />
        </mesh>
      </group>

      {/* Strut Diagonal Kiri & Kanan (Menghubungkan Sudut Atas Gawang ke Tanah Belakang) */}
      <group
        position={[-GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, GOAL_Z - GOAL_DEPTH / 2]}
        rotation={[diagPitch, 0, 0]}
      >
        <mesh>
          <boxGeometry args={[0.08, diagLen, 0.08]} />
          <meshBasicMaterial color={frameColor} toneMapped={false} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.11, diagLen + 0.04, 0.11]} />
          <meshBasicMaterial color={outlineColor} side={THREE.BackSide} toneMapped={false} />
        </mesh>
      </group>
      <group
        position={[GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, GOAL_Z - GOAL_DEPTH / 2]}
        rotation={[diagPitch, 0, 0]}
      >
        <mesh>
          <boxGeometry args={[0.08, diagLen, 0.08]} />
          <meshBasicMaterial color={frameColor} toneMapped={false} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.11, diagLen + 0.04, 0.11]} />
          <meshBasicMaterial color={outlineColor} side={THREE.BackSide} toneMapped={false} />
        </mesh>
      </group>

      {/* Palang Atas Belakang */}
      <group position={[0, GOAL_HEIGHT, GOAL_Z - GOAL_DEPTH]}>
        <mesh>
          <boxGeometry args={[GOAL_WIDTH + 0.12, 0.08, 0.08]} />
          <meshBasicMaterial color={frameColor} toneMapped={false} />
        </mesh>
        <mesh>
          <boxGeometry args={[GOAL_WIDTH + 0.16, 0.11, 0.11]} />
          <meshBasicMaterial color={outlineColor} side={THREE.BackSide} toneMapped={false} />
        </mesh>
      </group>

      {/* Jaring Belakang Reaktif Flat Design (Bereaksi secara elastis saat bola masuk) */}
      <mesh position={[0, GOAL_HEIGHT / 2, GOAL_Z - GOAL_DEPTH]}>
        <planeGeometry ref={backGeoRef} args={[GOAL_WIDTH, GOAL_HEIGHT, 18, 10]} />
        <meshBasicMaterial
          map={netTex}
          transparent
          opacity={0.72}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Jaring Atas Flat Design */}
      <mesh
        position={[0, GOAL_HEIGHT, GOAL_Z - GOAL_DEPTH / 2]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <planeGeometry ref={topGeoRef} args={[GOAL_WIDTH, GOAL_DEPTH, 16, 6]} />
        <meshBasicMaterial
          map={netTex}
          transparent
          opacity={0.65}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Jaring Samping Kiri & Kanan Flat Design */}
      <mesh
        position={[-GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, GOAL_Z - GOAL_DEPTH / 2]}
        rotation={[0, Math.PI / 2, 0]}
      >
        <planeGeometry args={[GOAL_DEPTH, GOAL_HEIGHT, 6, 8]} />
        <meshBasicMaterial
          map={netTex}
          transparent
          opacity={0.65}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh
        position={[GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, GOAL_Z - GOAL_DEPTH / 2]}
        rotation={[0, -Math.PI / 2, 0]}
      >
        <planeGeometry args={[GOAL_DEPTH, GOAL_HEIGHT, 6, 8]} />
        <meshBasicMaterial
          map={netTex}
          transparent
          opacity={0.65}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function PenaltyStageContent({
  screen,
  phase,
  turnRole,
  round,
  aiDifficulty,
  difficulty,
  lastOutcome,
  isSoftwareGl,
  activeVirtualKeys,
  parallaxOffsetRef,
  onStartAiming,
  onLaunchKick,
  onOutcome,
  onParadeCutaway,
  onAiCountdownChange,
  wrapElRef,
}: PenaltyCanvasProps & { wrapElRef: React.RefObject<HTMLDivElement | null> }) {
  const { camera, gl, size, invalidate } = useThree();
  const maxAnisotropy = useMemo(
    () => (isSoftwareGl ? 1 : Math.min(8, gl.capabilities.getMaxAnisotropy())),
    [gl, isSoftwareGl]
  );

  const pitchTex = useMemo(() => createPitchGrassTexture(maxAnisotropy), [maxAnisotropy]);
  const ballTex = useMemo(() => createKawaiiBallTexture(maxAnisotropy), [maxAnisotropy]);
  const boardTexs = useMemo(
    () => [0, 1, 2, 3].map((idx) => createStadiumBoardTexture(idx, maxAnisotropy)),
    [maxAnisotropy]
  );
  const contactShadowTex = useMemo(() => getContactShadowTexture(), []);
  const comicMoods = useMemo(() => createComicMoodTextures(maxAnisotropy), [maxAnisotropy]);

  useEffect(() => {
    return () => {
      pitchTex.dispose();
      ballTex.dispose();
      for (const b of boardTexs) {
        b.dispose();
      }
      comicMoods.sparkle.dispose();
      comicMoods.tears.dispose();
      comicMoods.gloom.dispose();
      comicMoods.musicNote.dispose();
    };
  }, [pitchTex, ballTex, boardTexs, comicMoods]);

  const pitchMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const pitchWhiteColor = useMemo(() => new THREE.Color('#FFFFFF'), []);
  const pitchSkyColor = useMemo(() => new THREE.Color('#FFFFFF'), []);

  const keeperBodyGroupRef = useRef<THREE.Group | null>(null);
  const keeperMoodAnchorRef = useRef<THREE.Group | null>(null);
  const keeperContactShadowRef = useRef<THREE.Mesh | null>(null);
  const limbGroupRefs = useRef<Record<LimbId, THREE.Group | null>>({
    tanganKiri: null,
    tanganKanan: null,
    kakiKiri: null,
    kakiKanan: null,
  });
  const elbowGroupRefs = useRef<Record<'tanganKiri' | 'tanganKanan', THREE.Group | null>>({
    tanganKiri: null,
    tanganKanan: null,
  });

  // Efek visual komik kawaii manga ringan (bintang kilau, air mata T_T, garis murung, not musik)
  const comicSparkleGroupRef = useRef<THREE.Group | null>(null);
  const comicTearsRef = useRef<THREE.Mesh | null>(null);
  const comicGloomRef = useRef<THREE.Mesh | null>(null);
  const comicNoteRef = useRef<THREE.Mesh | null>(null);

  const ballMeshRef = useRef<THREE.Mesh | null>(null);
  const ballShadowRef = useRef<THREE.Mesh | null>(null);
  const speedStreakRefs = useRef<Array<THREE.Mesh | null>>([]);
  const aimDotRefs = useRef<Array<THREE.Mesh | null>>([]);
  const aimTargetRingRef = useRef<THREE.Mesh | null>(null);
  const aiTelegraphRingRef = useRef<THREE.Mesh | null>(null);

  // VFX benturan tiang gawang & VFX tangkapan kiper
  const postRingRef = useRef<THREE.Mesh | null>(null);
  const postSparkRefs = useRef<Array<THREE.Mesh | null>>([]);
  const catchRingRef = useRef<THREE.Mesh | null>(null);
  const catchBurstRefs = useRef<Array<THREE.Mesh | null>>([]);

  // Garis kecepatan komik ringan (tanpa motion blur berat)
  const keeperSpeedLineRefs = useRef<Array<THREE.Mesh | null>>([]);
  const keeperSuperSpeedRef = useRef<boolean>(false);
  const aiOnCrossbarRef = useRef<boolean>(false);
  const aiRoundVfxTagRef = useRef<string>('');

  const physicsRef = useRef<PuppetPhysicsState>(createInitialPhysicsState(GOALKEEPER_RIG_CONFIG));
  const ballRef = useRef<BallState>(createInitialBallState());
  const keeperAiMemoryRef = useRef<KeeperAiMemory>(createKeeperAiMemory());

  const postBurstRef = useRef<{ active: boolean; elapsed: number; x: number; y: number; z: number }>({
    active: false,
    elapsed: 0,
    x: 0,
    y: 0,
    z: GOAL_Z,
  });
  const catchBurstRef = useRef<{ active: boolean; elapsed: number; x: number; y: number; z: number }>({
    active: false,
    elapsed: 0,
    x: 0,
    y: 0,
    z: KEEPER_Z,
  });
  const keeperReactionRef = useRef<{
    emotion: KeeperEmotion;
    catchHoldUntilMs: number;
    emotionStartedAtMs: number;
    variant: number;
  }>({
    emotion: 'idle',
    catchHoldUntilMs: 0,
    emotionStartedAtMs: 0,
    variant: 0,
  });
  const lastCelebrateVariantRef = useRef(-1);
  const lastDisappointedVariantRef = useRef(-1);
  const lastHeadCssRef = useRef({ x: -1, y: -1 });

  const effectiveAiLevel = getEffectiveAiLevel(difficulty, aiDifficulty);

  const propsRef = useRef({
    screen,
    phase,
    turnRole,
    round,
    aiDifficulty,
    difficulty,
    effectiveAiLevel,
    lastOutcome,
    onStartAiming,
    onLaunchKick,
    onOutcome,
    onParadeCutaway,
    onAiCountdownChange,
  });
  propsRef.current = {
    screen,
    phase,
    turnRole,
    round,
    aiDifficulty,
    difficulty,
    effectiveAiLevel,
    lastOutcome,
    onStartAiming,
    onLaunchKick,
    onOutcome,
    onParadeCutaway,
    onAiCountdownChange,
  };

  const aimDragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    samples: Array<{ x: number; y: number }>;
    params: KickParameters | null;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    samples: [],
    params: null,
  });

  const playerKeeperRef = useRef<{
    pointerActive: boolean;
    pointerWorldX: number | null;
    pointerWorldY: number | null;
    pointerPulseUntilMs: number;
    keysDown: Set<string>;
    virtualKeysDown: Set<string>;
    jumpElapsed: number | null;
    saltoElapsed: number | null;
    lieMode: -1 | 0 | 1;
    superJumpActive: boolean;
    superJumpPending: boolean;
    crossbarMode: 'none' | 'walk' | 'hang';
    walkTime: number;
  }>({
    pointerActive: false,
    pointerWorldX: null,
    pointerWorldY: null,
    pointerPulseUntilMs: 0,
    keysDown: new Set(),
    virtualKeysDown: new Set(),
    jumpElapsed: null,
    saltoElapsed: null,
    lieMode: 0,
    superJumpActive: false,
    superJumpPending: false,
    crossbarMode: 'none',
    walkTime: 0,
  });

  const aiWalkTimeRef = useRef(0);

  const aiKickTimerRef = useRef<{
    scheduledForTurnKey: string;
    countdown: number;
    totalDuration: number;
    whistled: boolean;
    kicked: boolean;
    lastLabel: string | null;
    plannedParams: KickParameters | null;
  }>({
    scheduledForTurnKey: '',
    countdown: 0,
    totalDuration: 3.0,
    whistled: false,
    kicked: false,
    lastLabel: null,
    plannedParams: null,
  });

  const camStateRef = useRef({
    posX: 0,
    posY: 2.15,
    posZ: 7.85,
    lookX: 0,
    lookY: 1.15,
    lookZ: -6.0,
    fov: 45,
    trauma: 0,
    slowMoRemaining: 0,
    lastDomAttrMs: 0,
  });

  const outcomeCamRef = useRef<{
    mode: 'none' | 'win' | 'loss';
    startedAtMs: number;
    orbitDir: -1 | 1;
  }>({
    mode: 'none',
    startedAtMs: 0,
    orbitDir: 1,
  });
  const paradeHitTriggeredRef = useRef(false);
  const outcomeSentForTurnRef = useRef(false);
  const flightElapsedRef = useRef(0);
  const lastFrameMsRef = useRef(performance.now());

  useEffect(() => {
    if (screen !== 'playing') {
      parallaxOffsetRef.current.cutaway = null;
      penaltyAudio.setSoundHoregCloseup(false);
      if (wrapElRef.current) wrapElRef.current.style.opacity = '1';
      return;
    }
    if (phase === 'ready') {
      resetBallState(ballRef.current);
      keeperSuperSpeedRef.current = false;
      aiOnCrossbarRef.current = false;
      aiRoundVfxTagRef.current = '';
      playerKeeperRef.current.crossbarMode = 'none';
      playerKeeperRef.current.saltoElapsed = null;
      playerKeeperRef.current.lieMode = 0;
      resetPhysicsState(physicsRef.current, GOALKEEPER_RIG_CONFIG);
      keeperAiMemoryRef.current = createKeeperAiMemory(round, effectiveAiLevel, difficulty);
      outcomeSentForTurnRef.current = false;
      paradeHitTriggeredRef.current = false;
      flightElapsedRef.current = 0;
      camStateRef.current.slowMoRemaining = 0;
      outcomeCamRef.current = { mode: 'none', startedAtMs: 0, orbitDir: 1 };
      parallaxOffsetRef.current.cutaway = null;
      penaltyAudio.setSoundHoregCloseup(false);
      if (wrapElRef.current) wrapElRef.current.style.opacity = '1';
      postBurstRef.current.active = false;
      catchBurstRef.current.active = false;
      keeperReactionRef.current = {
        emotion: 'idle',
        catchHoldUntilMs: 0,
        emotionStartedAtMs: performance.now(),
        variant: 0,
      };

      playerKeeperRef.current.pointerActive = false;
      playerKeeperRef.current.pointerWorldX = null;
      playerKeeperRef.current.pointerWorldY = null;
      playerKeeperRef.current.jumpElapsed = null;
      playerKeeperRef.current.superJumpActive = false;
      playerKeeperRef.current.superJumpPending = false;

      if (turnRole === 'player_kick') {
        penaltyAudio.play('whistle', { volume: 0.72, cooldownMs: 300 });
        propsRef.current.onAiCountdownChange?.(null);
      } else {
        const turnKey = `${round}-${turnRole}`;
        const level = getEffectiveAiLevel(difficulty, aiDifficulty);
        const dur = 3.0;
        aiKickTimerRef.current = {
          scheduledForTurnKey: turnKey,
          countdown: dur,
          totalDuration: dur,
          whistled: false,
          kicked: false,
          lastLabel: 'Bersiap!',
          plannedParams: generateAiKickParameters(level, Math.random()),
        };
        propsRef.current.onAiCountdownChange?.('Bersiap!');
      }
      invalidate();
    }
  }, [
    screen,
    phase,
    turnRole,
    round,
    aiDifficulty,
    difficulty,
    effectiveAiLevel,
    invalidate,
    parallaxOffsetRef,
    wrapElRef,
  ]);

  const applyPlayerKeeperAction = useCallback(
    (code: string) => {
      const pk = playerKeeperRef.current;
      const puppet = physicsRef.current;

      // Pastikan kontrol jurus pemain langsung aktif tanpa terhalang animasi reaksi ronde sebelumnya
      keeperReactionRef.current.emotion = 'idle';
      keeperReactionRef.current.catchHoldUntilMs = 0;

      if (code === 'KeyC' || code === 'Space') {
        pk.crossbarMode =
          pk.crossbarMode === 'none'
            ? 'walk'
            : pk.crossbarMode === 'walk'
              ? 'hang'
              : 'none';
        pk.jumpElapsed = null;
        pk.saltoElapsed = null;
        pk.superJumpActive = false;
        if (pk.crossbarMode === 'hang') pk.lieMode = 0;
        return;
      }

      if (code === 'KeyR') {
        pk.saltoElapsed = 0;
        pk.jumpElapsed = null;
        pk.lieMode = 0;
        penaltyAudio.play('whoosh', { volume: 0.65, cooldownMs: 120 });
        return;
      }

      if (code === 'KeyZ') {
        pk.saltoElapsed = null;
        pk.jumpElapsed = null;
        if (pk.crossbarMode === 'hang') {
          pk.crossbarMode = 'walk';
        }
        pk.lieMode = pk.lieMode === 0 ? 1 : pk.lieMode === 1 ? -1 : 0;
        return;
      }

      if (code === 'KeyF') {
        pk.lieMode = 0;
        return;
      }

      if ((code === 'ArrowDown' || code === 'KeyK') && pk.crossbarMode !== 'none') {
        pk.crossbarMode = pk.crossbarMode === 'walk' ? 'hang' : 'none';
        if (pk.crossbarMode === 'hang') pk.lieMode = 0;
        return;
      }

      if ((code === 'ArrowUp' || code === 'KeyI') && pk.crossbarMode === 'hang') {
        pk.crossbarMode = 'walk';
        return;
      }

      if (
        (code === 'ArrowUp' || code === 'KeyI') &&
        pk.jumpElapsed === null &&
        pk.saltoElapsed === null &&
        pk.crossbarMode === 'none' &&
        puppet.isGrounded
      ) {
        pk.lieMode = 0;
        pk.jumpElapsed = 0;
      }
    },
    []
  );

  useEffect(() => {
    const pk = playerKeeperRef.current;
    const next = new Set(activeVirtualKeys);
    for (const code of next) {
      if (!pk.virtualKeysDown.has(code)) {
        applyPlayerKeeperAction(code);
      }
    }
    pk.virtualKeysDown = next;
    invalidate();
  }, [activeVirtualKeys, applyPlayerKeeperAction, invalidate]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      ) {
        return;
      }
      if (!KEEPER_KEY_CODES.has(e.code)) return;
      if (propsRef.current.screen !== 'playing') return;
      if (propsRef.current.turnRole !== 'ai_kick') return;

      if (e.code.startsWith('Arrow') || e.code === 'Space') {
        e.preventDefault();
      }
      penaltyAudio.unlockAndPreload();

      const pk = playerKeeperRef.current;
      const firstPress = !pk.keysDown.has(e.code);
      pk.keysDown.add(e.code);
      pk.pointerActive = false;
      pk.pointerWorldX = null;

      if (firstPress) {
        applyPlayerKeeperAction(e.code);
      }
      invalidate();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (playerKeeperRef.current.keysDown.delete(e.code)) {
        invalidate();
      }
    };

    const clearAll = () => {
      playerKeeperRef.current.keysDown.clear();
      playerKeeperRef.current.pointerActive = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAll);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAll);
    };
  }, [applyPlayerKeeperAction, invalidate]);

  const clientToPlane = useCallback(
    (clientX: number, clientY: number, plane: THREE.Plane): { x: number; y: number } | null => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      const hit = _raycaster.ray.intersectPlane(plane, _hit);
      if (!hit) return null;
      return { x: hit.x, y: hit.y };
    },
    [camera, gl]
  );

  const computeAimFromDrag = useCallback(
    (
      startX: number,
      startY: number,
      curX: number,
      curY: number,
      samples: Array<{ x: number; y: number }>
    ): KickParameters | null => {
      const dyUp = startY - curY;
      if (dyUp < 14) return null;

      const rect = gl.domElement.getBoundingClientRect();
      const power = clamp(dyUp / Math.max(105, rect.height * 0.32), 0.25, 1.0);

      const goalHit = clientToPlane(curX, curY, _goalPlane);
      const targetX = goalHit
        ? clamp(goalHit.x, -GOAL_HALF_WIDTH - 1.25, GOAL_HALF_WIDTH + 1.25)
        : clamp(((curX - startX) / Math.max(120, rect.width * 0.28)) * GOAL_HALF_WIDTH, -4.8, 4.8);
      const targetY = goalHit
        ? clamp(goalHit.y, 0.28, GOAL_HEIGHT + 1.1)
        : clamp(0.35 + power * 2.25, 0.3, GOAL_HEIGHT + 0.9);

      let curve = 0;
      if (samples.length >= 4) {
        const mid = samples[Math.floor(samples.length * 0.5)];
        const lineMidX = (startX + curX) * 0.5;
        const bendPx = lineMidX - mid.x;
        curve = clamp(bendPx / 55, -0.95, 0.95);
      }

      return { targetX, targetY, power, curve };
    },
    [clientToPlane, gl]
  );

  useEffect(() => {
    const dom = gl.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const { screen: scr, phase: ph, turnRole: role } = propsRef.current;
      if (scr !== 'playing') return;

      penaltyAudio.unlockAndPreload();

      if (role === 'player_kick' && (ph === 'ready' || ph === 'aiming')) {
        aimDragRef.current = {
          active: true,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          curX: e.clientX,
          curY: e.clientY,
          samples: [{ x: e.clientX, y: e.clientY }],
          params: null,
        };
        if (ph === 'ready') {
          propsRef.current.onStartAiming();
        }
        invalidate();
      } else if (role === 'ai_kick' && (ph === 'ready' || ph === 'aiming' || ph === 'flight')) {
        const pt = clientToPlane(e.clientX, e.clientY, _keeperPlane);
        if (pt) {
          const pk = playerKeeperRef.current;
          pk.pointerActive = true;
          pk.pointerWorldX = pt.x;
          pk.pointerWorldY = pt.y;
          pk.pointerPulseUntilMs = performance.now() + 450;
          if (pt.y >= GOAL_HEIGHT + 0.08) {
            pk.crossbarMode = 'walk';
            pk.lieMode = 0;
          } else if (pt.y >= GOAL_HEIGHT - 0.55) {
            pk.crossbarMode = 'hang';
            pk.lieMode = 0;
          } else if (pt.y < 1.35) {
            pk.crossbarMode = 'none';
          }
          keeperReactionRef.current.emotion = 'idle';
          if (pt.y > 1.85 && pk.crossbarMode === 'none' && pk.jumpElapsed === null && physicsRef.current.isGrounded) {
            pk.jumpElapsed = 0;
          }
          invalidate();
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const { screen: scr, phase: ph, turnRole: role } = propsRef.current;
      if (scr !== 'playing') return;

      if (role === 'player_kick' && aimDragRef.current.active && aimDragRef.current.pointerId === e.pointerId) {
        const drag = aimDragRef.current;
        drag.curX = e.clientX;
        drag.curY = e.clientY;
        drag.samples.push({ x: e.clientX, y: e.clientY });
        if (drag.samples.length > 48) drag.samples.shift();
        drag.params = computeAimFromDrag(drag.startX, drag.startY, drag.curX, drag.curY, drag.samples);
        invalidate();
      } else if (role === 'ai_kick' && (ph === 'ready' || ph === 'aiming' || ph === 'flight')) {
        if (playerKeeperRef.current.pointerActive || e.buttons === 1) {
          const pt = clientToPlane(e.clientX, e.clientY, _keeperPlane);
          if (pt) {
            const pk = playerKeeperRef.current;
            pk.pointerActive = true;
            pk.pointerWorldX = pt.x;
            pk.pointerWorldY = pt.y;
            pk.pointerPulseUntilMs = performance.now() + 350;
            if (propsRef.current.difficulty !== 'easy') {
              if (pt.y >= GOAL_HEIGHT + 0.08) {
                pk.crossbarMode = 'walk';
              } else if (pt.y >= GOAL_HEIGHT - 0.55) {
                pk.crossbarMode = 'hang';
              } else if (pt.y < 1.35) {
                pk.crossbarMode = 'none';
              }
            }
            if (pt.y > 1.95 && pk.crossbarMode === 'none' && pk.jumpElapsed === null && physicsRef.current.isGrounded) {
              pk.jumpElapsed = 0;
            }
            invalidate();
          }
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const drag = aimDragRef.current;
      if (drag.active && drag.pointerId === e.pointerId) {
        const params = computeAimFromDrag(drag.startX, drag.startY, e.clientX, e.clientY, drag.samples);
        drag.active = false;
        drag.pointerId = null;
        drag.params = null;

        if (params && propsRef.current.screen === 'playing' && propsRef.current.turnRole === 'player_kick') {
          launchBall(ballRef.current, params);
          flightElapsedRef.current = 0;
          outcomeSentForTurnRef.current = false;
          const kickPan = clamp((params.targetX / GOAL_HALF_WIDTH) * 0.45, -0.5, 0.5);
          penaltyAudio.play('kick', { volume: 0.96, pan: kickPan * 0.4, cooldownMs: 80 });
          if (params.power > 0.5) {
            window.setTimeout(
              () => penaltyAudio.play('whoosh', { volume: 0.74, pan: kickPan, cooldownMs: 80 }),
              40
            );
          }
          propsRef.current.onLaunchKick();
        }
        invalidate();
      }

      if (playerKeeperRef.current.pointerActive) {
        playerKeeperRef.current.pointerActive = false;
        invalidate();
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [clientToPlane, computeAimFromDrag, gl, invalidate]);

  useEffect(() => {
    if (!isSoftwareGl) return;
    let cancelled = false;
    let timerId = 0;

    const tick = () => {
      if (cancelled) return;
      timerId = scheduleAfterDraw(
        gl,
        () => {
          if (!cancelled) {
            invalidate();
            tick();
          }
        },
        screen === 'playing' ? 52 : 110
      );
    };
    tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [isSoftwareGl, gl, invalidate, screen]);

  const applyKeeperTransforms = useCallback(
    (st: PuppetPhysicsState, reactionPose: KeeperPoseOverride | null, tNow: number) => {
      const role = propsRef.current.turnRole;
      const aiStunt = keeperAiMemoryRef.current.stuntMode;
      const pkCrossbar = playerKeeperRef.current.crossbarMode;

      const stuntZ =
        reactionPose === null
          ? role === 'player_kick'
            ? aiStunt === 'crossbar_hang'
              ? -0.24 / KEEPER_SCALE
              : aiOnCrossbarRef.current || aiStunt === 'crossbar_walk' || aiStunt === 'lie_crossbar'
                ? -0.35 / KEEPER_SCALE
                : 0
            : pkCrossbar === 'hang'
              ? -0.24 / KEEPER_SCALE
              : pkCrossbar === 'walk'
                ? -0.35 / KEEPER_SCALE
                : 0
          : 0;
      const zOffset = reactionPose?.zOffset ?? stuntZ;
      const xOffset = reactionPose?.xOffset ?? 0;

      if (keeperBodyGroupRef.current) {
        keeperBodyGroupRef.current.position.set(st.bodyX + xOffset, st.bodyY, zOffset);
        keeperBodyGroupRef.current.rotation.set(0, 0, st.bodyAngle);
        // Pastikan karakter TIDAK PERNAH melakukan mirror-flip
        keeperBodyGroupRef.current.scale.set(1, 1, 1);
      }

      // Counter-rotate mood anchor agar ekspresi komik (air mata / bintang / not) tetap tegak
      if (keeperMoodAnchorRef.current) {
        keeperMoodAnchorRef.current.rotation.set(0, 0, -st.bodyAngle);
      }

      const isKeyE =
        playerKeeperRef.current.keysDown.has('KeyE') ||
        playerKeeperRef.current.virtualKeysDown.has('KeyE');

      const elbowBend = reactionPose?.elbowBend ?? (isKeyE ? 1.85 : 0.35);
      const shoulderYaw = reactionPose?.shoulderYaw ?? (isKeyE ? 0.42 : 0.12);

      // Tangan Kiri: menekuk ke dalam menuju dada / bola
      const leftArmGrp = limbGroupRefs.current.tanganKiri;
      if (leftArmGrp) {
        leftArmGrp.rotation.set(0, -shoulderYaw, st.limbs.tanganKiri.angle);
      }
      const leftElbow = elbowGroupRefs.current.tanganKiri;
      if (leftElbow) {
        leftElbow.rotation.set(0, -shoulderYaw * 0.5, elbowBend);
      }

      // Tangan Kanan: menekuk ke dalam menuju dada / bola
      const rightArmGrp = limbGroupRefs.current.tanganKanan;
      if (rightArmGrp) {
        rightArmGrp.rotation.set(0, shoulderYaw, st.limbs.tanganKanan.angle);
      }
      const rightElbow = elbowGroupRefs.current.tanganKanan;
      if (rightElbow) {
        rightElbow.rotation.set(0, shoulderYaw * 0.5, -elbowBend);
      }

      // Kaki Kiri & Kanan
      if (limbGroupRefs.current.kakiKiri) {
        limbGroupRefs.current.kakiKiri.rotation.set(0, 0, st.limbs.kakiKiri.angle);
      }
      if (limbGroupRefs.current.kakiKanan) {
        limbGroupRefs.current.kakiKanan.rotation.set(0, 0, st.limbs.kakiKanan.angle);
      }

      if (keeperContactShadowRef.current) {
        const hAbove = Math.max(0, st.bodyY - GOALKEEPER_RIG_CONFIG.body.baseWorldY);
        const sc = Math.max(0.45, 1 - hAbove * 0.15);
        keeperContactShadowRef.current.position.set(st.bodyX + xOffset, 0.015, zOffset - 0.05);
        keeperContactShadowRef.current.scale.set(sc, sc * 0.3, 1);
        const mat = keeperContactShadowRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0.08, 0.3 * Math.exp(-hAbove * 0.38));
      }

      // Visual effect kecepatan ringan (speed lines gaya komik) TANPA motion blur afterimage
      const speedMag = Math.hypot(st.velX, st.velY);
      const showStreaks = (keeperSuperSpeedRef.current || speedMag > 4.4) && speedMag > 2.2;
      const dirAngle = Math.atan2(st.velY, st.velX || 0.001);
      for (let i = 0; i < KEEPER_SPEED_LINE_COUNT; i++) {
        const line = keeperSpeedLineRefs.current[i];
        if (!line) continue;
        if (showStreaks) {
          line.visible = true;
          const spreadY =
            (i - (KEEPER_SPEED_LINE_COUNT - 1) / 2) * 0.52 + Math.sin(tNow * 22 + i) * 0.12;
          const lag = 0.65 + (i % 3) * 0.42;
          line.position.set(
            st.bodyX + xOffset - Math.cos(dirAngle) * lag,
            st.bodyY + spreadY - Math.sin(dirAngle) * lag,
            zOffset - 0.08
          );
          line.rotation.set(0, 0, dirAngle);
          line.scale.set(clamp(speedMag / 9, 0.9, 2.3), 1, 1);
          const mat = line.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.78 - (i % 3) * 0.16;
        } else {
          line.visible = false;
        }
      }
    },
    []
  );

  useFrame(({ clock }, rawDelta) => {
    const nowMs = performance.now();
    const measuredDt = (nowMs - lastFrameMsRef.current) / 1000;
    lastFrameMsRef.current = nowMs;
    const realDt = isSoftwareGl
      ? Math.min(0.04, Math.max(0.018, measuredDt))
      : Math.min(rawDelta, 0.045);

    const {
      screen: scr,
      phase: ph,
      turnRole: role,
      effectiveAiLevel: effLevel,
    } = propsRef.current;
    const camSt = camStateRef.current;

    // 0. Sinkronkan warna flat 2D lapangan dengan siklus Siang -> Sore -> Malam -> Pagi
    const sky = parallaxOffsetRef.current.sky;
    if (sky && pitchMatRef.current) {
      pitchSkyColor.set(sky.hemiSkyColor);
      pitchMatRef.current.color.lerpColors(pitchWhiteColor, pitchSkyColor, 0.24);
    }

    let timeScale = 1.0;
    if (camSt.slowMoRemaining > 0) {
      camSt.slowMoRemaining = Math.max(0, camSt.slowMoRemaining - realDt);
      timeScale = 0.28;
    }
    const simDt = scr === 'paused' ? 0 : realDt * timeScale;
    const tElapsed = clock.getElapsedTime();

    const ball = ballRef.current;
    const puppet = physicsRef.current;

    // Tentukan pose tangkapan / selebrasi konyol / kecewa aktif
    let reactionPose: KeeperPoseOverride | null = null;
    let reactionTargetBodyX: number | null = null;
    if (scr === 'playing') {
      const react = keeperReactionRef.current;
      const holdMs = Math.max(react.emotionStartedAtMs, react.catchHoldUntilMs);
      const emotionElapsed = Math.max(0, (nowMs - holdMs) / 1000);
      if (nowMs < react.catchHoldUntilMs && ball.catchStyle) {
        const catchRes = computeCatchKeeperPose(
          ball.catchStyle,
          ball.catchPinSide,
          ball.sillyTrickVariant,
          tElapsed
        );
        reactionPose = catchRes.pose;
        reactionTargetBodyX = catchRes.targetBodyX;
      } else if (react.emotion !== 'idle') {
        reactionPose = computeEmotionKeeperPose(react.emotion, emotionElapsed, react.variant);
      }
    }

    // 1. Update Kiper Wayang (Title Idle / AI Keeper / Player Keeper)
    const activeDifficulty = propsRef.current.difficulty;
    if (scr === 'title') {
      keeperSuperSpeedRef.current = false;
      const titleMoveVel = Math.cos(tElapsed * 1.6) * 1.9;
      aiWalkTimeRef.current += simDt * (Math.abs(titleMoveVel) > 0.35 ? 1.25 : 0.4);
      stepPuppetPhysics(
        puppet,
        GOALKEEPER_RIG_CONFIG,
        {
          gravityEnabled: true,
          autoCenterEnabled: true,
          lockUpright: true,
          keeperAgileMode: true,
          targetBodyX: Math.sin(tElapsed * 1.6) * 2.1,
          pcInput: {
            moveDir: Math.abs(titleMoveVel) > 0.35 ? (titleMoveVel > 0 ? 1 : -1) : 0,
            crouch: false,
            jumpElapsed: null,
            raiseArmLeft: Math.sin(tElapsed * 2.6) > 0.15,
            raiseArmRight: Math.cos(tElapsed * 2.6) > 0.15,
            raiseLegLeft: false,
            raiseLegRight: false,
            walkTime: aiWalkTimeRef.current,
            screenHalfWidth: GOALKEEPER_RIG_CONFIG.stageHalfWidth,
          },
          preset: 'none',
          presetTime: 0,
          dragTarget: null,
        },
        simDt
      );
    } else if (scr === 'playing' || scr === 'gameover') {
      if (role === 'player_kick') {
        const aiDecision = evaluateKeeperAi(
          keeperAiMemoryRef.current,
          ball,
          puppet.bodyX,
          effLevel,
          tElapsed,
          simDt,
          GOALKEEPER_RIG_CONFIG.stageHalfWidth,
          activeDifficulty
        );
        keeperSuperSpeedRef.current = Boolean(aiDecision.superSpeed);
        aiOnCrossbarRef.current = Boolean(aiDecision.onCrossbar);

        const mem = keeperAiMemoryRef.current;
        if (!ball.active && reactionPose === null) {
          if (mem.stuntMode === 'salto_combo') {
            if (mem.stuntElapsed < 0.2 && aiRoundVfxTagRef.current !== 'salto-1') {
              aiRoundVfxTagRef.current = 'salto-1';
            } else if (
              mem.stuntElapsed >= 1.35 &&
              mem.stuntElapsed < 1.55 &&
              aiRoundVfxTagRef.current !== 'salto-2'
            ) {
              aiRoundVfxTagRef.current = 'salto-2';
            }
          } else if (mem.stuntMode === 'silly_antics' && aiRoundVfxTagRef.current !== 'aneh') {
            aiRoundVfxTagRef.current = 'aneh';
          }
        }

        if (Math.abs(puppet.velX) > 0.48 || aiDecision.pcInput.moveDir !== 0) {
          aiWalkTimeRef.current += simDt * (aiDecision.superSpeed ? 2.4 : 1.4);
        }
        stepPuppetPhysics(
          puppet,
          GOALKEEPER_RIG_CONFIG,
          {
            gravityEnabled: true,
            autoCenterEnabled: true,
            lockUpright: true,
            keeperAgileMode: true,
            superSpeed: Boolean(aiDecision.superSpeed),
            reactionPose,
            targetBodyX:
              reactionTargetBodyX !== null
                ? reactionTargetBodyX
                : reactionPose
                  ? puppet.bodyX
                  : aiDecision.targetBodyX,
            targetBodyY: reactionPose ? null : (aiDecision.targetBodyY ?? null),
            pcInput: {
              ...aiDecision.pcInput,
              walkTime: aiWalkTimeRef.current,
            },
            preset: 'none',
            presetTime: 0,
            dragTarget: null,
          },
          simDt
        );
      } else {
        const pk = playerKeeperRef.current;
        const isKey = (code: string) => pk.keysDown.has(code) || pk.virtualKeysDown.has(code);
        const isInsaneKeeper = activeDifficulty !== 'easy';
        const isAnticsHeld = isKey('KeyF');

        const keyLeft = isKey('ArrowLeft') || isKey('KeyJ');
        const keyRight = isKey('ArrowRight') || isKey('KeyL');
        const moveDir: -1 | 0 | 1 = keyRight && !keyLeft ? 1 : keyLeft && !keyRight ? -1 : 0;

        if (moveDir !== 0 || Math.abs(puppet.velX) > 0.48) {
          pk.walkTime += simDt * (isInsaneKeeper ? 2.2 : 1.42);
        }

        if (pk.jumpElapsed !== null) {
          pk.jumpElapsed += simDt * (isInsaneKeeper ? 1.35 : 1.0);
          if (pk.jumpElapsed >= PC_JUMP_DURATION) {
            pk.jumpElapsed = null;
          }
        } else if (
          (isKey('ArrowUp') || isKey('KeyI')) &&
          pk.crossbarMode === 'none' &&
          pk.saltoElapsed === null &&
          puppet.isGrounded &&
          puppet.velY <= 0.1
        ) {
          pk.jumpElapsed = 0;
        }

        let saltoBodyAngle: number | null = null;
        let saltoTargetY: number | null = null;
        let saltoAllowUnwrapped = false;
        if (pk.saltoElapsed !== null) {
          pk.saltoElapsed += simDt;
          const u = clamp(pk.saltoElapsed / PLAYER_SALTO_DURATION, 0, 1);
          const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          saltoBodyAngle = -ease * Math.PI * 2;
          saltoAllowUnwrapped = true;
          const baseSaltoY =
            pk.crossbarMode !== 'none'
              ? CROSSBAR_WALK_BODY_Y
              : GOALKEEPER_RIG_CONFIG.body.baseWorldY;
          saltoTargetY = baseSaltoY + 4 * u * (1 - u) * 1.75;
          if (pk.saltoElapsed >= PLAYER_SALTO_DURATION) {
            pk.saltoElapsed = null;
          }
        }

        const pointerLive = pk.pointerActive || nowMs < pk.pointerPulseUntilMs;
        let pointerIntent: ReturnType<typeof computePlayerKeeperPointerIntent> | null = null;
        if (pointerLive && pk.pointerWorldX !== null && pk.pointerWorldY !== null && moveDir === 0) {
          pointerIntent = computePlayerKeeperPointerIntent(
            pk.pointerWorldX,
            pk.pointerWorldY,
            puppet.bodyX,
            GOALKEEPER_RIG_CONFIG.stageHalfWidth
          );
        }

        let targetBodyY: number | null = saltoTargetY;
        if (targetBodyY === null) {
          if (pk.crossbarMode === 'walk') {
            targetBodyY = pk.lieMode !== 0 ? CROSSBAR_LIE_BODY_Y : CROSSBAR_WALK_BODY_Y;
          } else if (pk.crossbarMode === 'hang') {
            targetBodyY = CROSSBAR_HANG_BODY_Y;
          } else if (
            isInsaneKeeper &&
            pointerIntent &&
            pk.pointerWorldY !== null &&
            pk.pointerWorldY > 1.55
          ) {
            targetBodyY = clamp(pk.pointerWorldY / KEEPER_SCALE - 0.1, 2.55, 3.85);
          }
        }

        const playerSuperSpeed =
          (isInsaneKeeper &&
            (moveDir !== 0 ||
              pk.jumpElapsed !== null ||
              pk.crossbarMode !== 'none' ||
              Boolean(pointerIntent))) ||
          pk.saltoElapsed !== null;
        keeperSuperSpeedRef.current = playerSuperSpeed;

        const anticsBeat = Math.sin(tElapsed * 11);
        const pcInput: PcControlInput = {
          moveDir,
          crouch:
            pk.crossbarMode === 'none' &&
            pk.lieMode === 0 &&
            pk.saltoElapsed === null &&
            (isKey('ArrowDown') || isKey('KeyK') || Boolean(pointerIntent?.wantCrouch)),
          jumpElapsed: pk.crossbarMode === 'none' && pk.saltoElapsed === null ? pk.jumpElapsed : null,
          superJumpActive: pk.superJumpActive,
          superJumpTrigger: pk.superJumpPending,
          superSpeed: playerSuperSpeed,
          raiseArmLeft:
            pk.crossbarMode === 'hang' ||
            pk.saltoElapsed !== null ||
            (isAnticsHeld && Math.sin(tElapsed * 14) > -0.2) ||
            isKey('KeyQ') ||
            isKey('KeyE') ||
            Boolean(pointerIntent?.raiseArmLeft),
          raiseArmRight:
            pk.crossbarMode === 'hang' ||
            pk.saltoElapsed !== null ||
            (isAnticsHeld && Math.cos(tElapsed * 14) > -0.2) ||
            isKey('KeyW') ||
            isKey('KeyE') ||
            Boolean(pointerIntent?.raiseArmRight),
          raiseBothArms: pk.crossbarMode === 'hang' || isKey('KeyE'),
          raiseLegLeft:
            pk.saltoElapsed !== null
              ? true
              : isAnticsHeld
                ? anticsBeat > 0.15
                : pk.crossbarMode === 'walk' && pk.lieMode === 0
                  ? false
                  : isKey('KeyA') || isKey('KeyD') || Boolean(pointerIntent?.raiseLegLeft),
          raiseLegRight:
            pk.saltoElapsed !== null
              ? true
              : isAnticsHeld
                ? anticsBeat < -0.15
                : pk.crossbarMode === 'walk' && pk.lieMode === 0
                  ? false
                  : isKey('KeyS') || isKey('KeyD') || Boolean(pointerIntent?.raiseLegRight),
          raiseBothLegs: isKey('KeyD') || pk.saltoElapsed !== null,
          lieSide: pk.saltoElapsed !== null ? 0 : pk.lieMode,
          bodyAngleOverride: saltoBodyAngle,
          allowUnwrappedAngle: saltoAllowUnwrapped,
          leanDir: isAnticsHeld
            ? anticsBeat > 0.25
              ? 1
              : anticsBeat < -0.25
                ? -1
                : 0
            : isKey('KeyU')
              ? -1
              : isKey('KeyO')
                ? 1
                : (pointerIntent?.leanDir ?? 0),
          walkTime: pk.walkTime + (isAnticsHeld ? tElapsed * 1.4 : 0),
          screenHalfWidth: GOALKEEPER_RIG_CONFIG.stageHalfWidth,
        };

        stepPuppetPhysics(
          puppet,
          GOALKEEPER_RIG_CONFIG,
          {
            gravityEnabled: true,
            autoCenterEnabled: Boolean(pointerIntent) || reactionTargetBodyX !== null,
            lockUpright: true,
            keeperAgileMode: true,
            superSpeed: playerSuperSpeed,
            reactionPose,
            targetBodyX:
              reactionTargetBodyX !== null
                ? reactionTargetBodyX
                : pointerIntent
                  ? pointerIntent.targetBodyX
                  : null,
            targetBodyY: reactionPose ? null : targetBodyY,
            pcInput,
            preset: 'none',
            presetTime: 0,
            dragTarget: null,
          },
          simDt
        );

        if (pk.superJumpPending) pk.superJumpPending = false;
        else if (pk.superJumpActive && puppet.isGrounded && puppet.velY <= 0.05) {
          pk.superJumpActive = false;
        }
      }
    }

    applyKeeperTransforms(puppet, reactionPose, tElapsed);

    // Update Efek Ekspresi Komik Kawaii Manga di sekitar kiper (sparkle selebrasi, air mata T_T, garis murung, not musik)
    const activeEmotion = keeperReactionRef.current.emotion;
    const showCelebrateMood =
      scr === 'playing' &&
      activeEmotion === 'celebrate' &&
      nowMs >= keeperReactionRef.current.catchHoldUntilMs;
    const showDisappointMood = scr === 'playing' && activeEmotion === 'disappointed';
    const showAnticsMood =
      scr === 'playing' &&
      reactionPose === null &&
      ((role === 'player_kick' &&
        (keeperAiMemoryRef.current.stuntMode === 'silly_antics' ||
          keeperAiMemoryRef.current.stuntMode === 'lie_crossbar')) ||
        (role === 'ai_kick' &&
          (playerKeeperRef.current.keysDown.has('KeyF') ||
            playerKeeperRef.current.virtualKeysDown.has('KeyF'))));

    if (comicSparkleGroupRef.current) {
      const showSparkle = showCelebrateMood || (role === 'ai_kick' && playerKeeperRef.current.saltoElapsed !== null);
      comicSparkleGroupRef.current.visible = showSparkle;
      if (showSparkle) {
        comicSparkleGroupRef.current.rotation.z = tElapsed * 1.8;
        comicSparkleGroupRef.current.position.y = 1.95 + Math.abs(Math.sin(tElapsed * 5)) * 0.12;
      }
    }
    if (comicTearsRef.current) {
      comicTearsRef.current.visible = showDisappointMood;
      if (showDisappointMood) {
        const drop = (tElapsed * 1.6) % 1;
        comicTearsRef.current.position.set(0, 1.05 - drop * 0.14, 0.24);
        comicTearsRef.current.scale.set(1, 1, 1);
      }
    }
    if (comicGloomRef.current) {
      comicGloomRef.current.visible = showDisappointMood;
      if (showDisappointMood) {
        comicGloomRef.current.position.set(0.5, 1.98, 0.22);
      }
    }
    if (comicNoteRef.current) {
      const showNote = showCelebrateMood || showAnticsMood;
      comicNoteRef.current.visible = showNote;
      if (showNote) {
        comicNoteRef.current.position.set(
          -0.62,
          1.88 + Math.abs(Math.cos(tElapsed * 4)) * 0.14,
          0.22
        );
        comicNoteRef.current.rotation.z = Math.sin(tElapsed * 4) * 0.12;
      }
    }

    // 2. AI Penendang countdown: "Bersiap!" lalu "3", "2", "1" -> tendangan otomatis
    if (scr === 'playing' && role === 'ai_kick' && (ph === 'ready' || ph === 'aiming')) {
      const timer = aiKickTimerRef.current;
      if (!timer.kicked && timer.plannedParams) {
        const countdownDt = Math.min(0.25, Math.max(0.001, measuredDt));
        timer.countdown -= countdownDt;
        const elapsed = timer.totalDuration - timer.countdown;
        const progress = clamp(elapsed / timer.totalDuration, 0, 1);

        let nextLabel: string = 'Bersiap!';
        if (elapsed >= 2.25) nextLabel = '1';
        else if (elapsed >= 1.5) nextLabel = '2';
        else if (elapsed >= 0.75) nextLabel = '3';

        if (nextLabel !== timer.lastLabel) {
          timer.lastLabel = nextLabel;
          propsRef.current.onAiCountdownChange?.(nextLabel);
        }

        if (!timer.whistled && elapsed >= 2.25) {
          timer.whistled = true;
          penaltyAudio.play('whistle', { volume: 0.72, cooldownMs: 300 });
        }

        if (aiTelegraphRingRef.current) {
          aiTelegraphRingRef.current.visible = true;
          const pulse = 1 + Math.sin(progress * Math.PI * 8) * 0.14;
          aiTelegraphRingRef.current.scale.set(pulse, pulse, 1);
        }

        if (timer.countdown <= 0) {
          timer.kicked = true;
          timer.lastLabel = null;
          propsRef.current.onAiCountdownChange?.(null);
          if (aiTelegraphRingRef.current) aiTelegraphRingRef.current.visible = false;
          launchBall(ball, timer.plannedParams);
          flightElapsedRef.current = 0;
          outcomeSentForTurnRef.current = false;
          const kickPan = clamp((timer.plannedParams.targetX / GOAL_HALF_WIDTH) * 0.45, -0.5, 0.5);
          penaltyAudio.play('kick', { volume: 0.96, pan: kickPan * 0.4, cooldownMs: 80 });
          if (timer.plannedParams.power > 0.5) {
            window.setTimeout(
              () => penaltyAudio.play('whoosh', { volume: 0.72, pan: kickPan, cooldownMs: 80 }),
              40
            );
          }
          propsRef.current.onLaunchKick();
        }
      }
    } else if (aiTelegraphRingRef.current) {
      aiTelegraphRingRef.current.visible = false;
    }

    // 3. Simulasi Bola & Deteksi Tabrakan (TETAP berjalan saat 'resolved' agar bola memantul, menggelinding & diam)
    if (
      scr === 'playing' &&
      (ph === 'flight' || ph === 'caught' || ph === 'resolved') &&
      ball.active
    ) {
      flightElapsedRef.current += simDt;

      // Lepaskan bola dari tangan kiper setelah momen tangkapan agar jatuh ke rumput mengikuti gravitasi
      if (
        ball.caughtPart !== null &&
        keeperReactionRef.current.catchHoldUntilMs > 0 &&
        nowMs >= keeperReactionRef.current.catchHoldUntilMs
      ) {
        releaseCaughtBall(ball);
      }

      const stepEvents = stepBallPhysics(ball, puppet, simDt, {
        allowKeeperCollision: !outcomeSentForTurnRef.current,
        isPlayerKeeper: role === 'ai_kick',
      });

      const ballPan = clamp(ball.x / GOAL_HALF_WIDTH, -0.85, 0.85);

      if (stepEvents.bouncedGround) {
        penaltyAudio.play('save_catch', {
          volume: 0.34,
          playbackRate: 0.8,
          pan: ballPan,
          cooldownMs: 140,
        });
      }

      if (stepEvents.hitPost && ball.postHitPoint) {
        postBurstRef.current = {
          active: true,
          elapsed: 0,
          x: ball.postHitPoint.x,
          y: ball.postHitPoint.y,
          z: ball.postHitPoint.z,
        };
        penaltyAudio.play('post_hit', { volume: 0.94, pan: ballPan, cooldownMs: 140 });
      }

      if ((stepEvents.outcome === 'caught' || stepEvents.outcome === 'saved') && ball.catchHitPoint) {
        catchBurstRef.current = {
          active: true,
          elapsed: 0,
          x: ball.catchHitPoint.x,
          y: ball.catchHitPoint.y,
          z: ball.catchHitPoint.z,
        };
      }

      if (stepEvents.outcome && !outcomeSentForTurnRef.current) {
        outcomeSentForTurnRef.current = true;
        const out = stepEvents.outcome;

        if (out === 'goal') {
          camSt.trauma = 0.55;
          parallaxOffsetRef.current.celebratingUntilMs = nowMs + 2600;
          const nextDisVariant = pickRandomVariant(
            DISAPPOINTED_VARIANT_COUNT,
            lastDisappointedVariantRef.current
          );
          lastDisappointedVariantRef.current = nextDisVariant;
          keeperReactionRef.current = {
            emotion: 'disappointed',
            catchHoldUntilMs: 0,
            emotionStartedAtMs: nowMs,
            variant: nextDisVariant,
          };
          outcomeCamRef.current = {
            mode: 'loss',
            startedAtMs: nowMs,
            orbitDir: ball.x >= 0 ? -1 : 1,
          };
          penaltyAudio.play('net_goal', { volume: 0.96, pan: ballPan, cooldownMs: 100 });
          penaltyAudio.play('shout_goal', { volume: 0.9, pan: ballPan * 0.4, cooldownMs: 250 });
        } else if (out === 'caught' || out === 'saved') {
          camSt.slowMoRemaining = 0.42;
          camSt.trauma = 0.45;
          const nextCelVariant = pickRandomVariant(
            CELEBRATE_VARIANT_COUNT,
            lastCelebrateVariantRef.current
          );
          lastCelebrateVariantRef.current = nextCelVariant;
          keeperReactionRef.current = {
            emotion: 'celebrate',
            catchHoldUntilMs: out === 'caught' ? nowMs + 420 : 0,
            emotionStartedAtMs: nowMs,
            variant: nextCelVariant,
          };
          outcomeCamRef.current = {
            mode: 'win',
            startedAtMs: nowMs,
            orbitDir: puppet.bodyX >= 0 ? -1 : 1,
          };
          penaltyAudio.play('save_catch', { volume: 1.0, pan: ballPan, cooldownMs: 100 });
          penaltyAudio.play('shout_save', { volume: 0.88, pan: ballPan * 0.4, cooldownMs: 250 });
        } else if (out === 'post') {
          camSt.trauma = 0.65;
          penaltyAudio.play('post_hit', { volume: 1.0, pan: ballPan, cooldownMs: 100 });
          penaltyAudio.play('shout_miss', { volume: 0.85, pan: ballPan * 0.4, cooldownMs: 250 });
        } else if (out === 'missed') {
          penaltyAudio.play('shout_miss', { volume: 0.82, pan: ballPan * 0.4, cooldownMs: 250 });
        }

        propsRef.current.onOutcome(out);
      } else if (
        !outcomeSentForTurnRef.current &&
        (flightElapsedRef.current > 2.4 || (ball.isSettled && !ball.hasCrossedGoalPlane))
      ) {
        outcomeSentForTurnRef.current = true;
        penaltyAudio.play('shout_miss', { volume: 0.8, pan: ballPan * 0.4, cooldownMs: 250 });
        propsRef.current.onOutcome(ball.hitPost ? 'post' : 'missed');
      }

      // Deteksi bola melambung keluar gawang dan mengenai pawai Sound Horeg pada latar belakang
      if (!paradeHitTriggeredRef.current && shouldTriggerParadeHitCutaway(ball)) {
        paradeHitTriggeredRef.current = true;
        if (!outcomeSentForTurnRef.current) {
          outcomeSentForTurnRef.current = true;
          propsRef.current.onOutcome('missed');
        }
        _projVec.set(ball.x, ball.y, ball.z).project(camera);
        const vpW = parallaxOffsetRef.current.viewportW ?? size.width;
        const hitScreenX = clamp((_projVec.x * 0.5 + 0.5) * vpW, 24, Math.max(25, vpW - 24));
        const convoyTime = parallaxOffsetRef.current.convoyTimeSec ?? tElapsed;
        const urbanUnit = parallaxOffsetRef.current.urbanUnit ?? 1.0;
        const hitRes = hitTestSoundHoregConvoy(
          hitScreenX,
          vpW,
          convoyTime,
          urbanUnit,
          parallaxOffsetRef.current.x * 28
        );

        ball.active = false;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;

        parallaxOffsetRef.current.cutaway = {
          active: true,
          startedAtMs: nowMs,
          enterMs: CUTAWAY_ENTER_MS,
          holdMs: CUTAWAY_HOLD_MS,
          exitMs: CUTAWAY_EXIT_MS,
          hitKind: hitRes.kind,
          invariantWorldUnits: hitRes.invariantWorldUnits,
          hitScreenX: hitRes.hitScreenX,
          hitLabel: hitRes.label,
        };
        penaltyAudio.setSoundHoregCloseup(true);
        window.setTimeout(() => {
          penaltyAudio.play('save_catch', { volume: 0.72, playbackRate: 0.85, cooldownMs: 80 });
        }, 220);
        propsRef.current.onParadeCutaway?.(CUTAWAY_TOTAL_MS);
      }
    }

    // 3b. Sinkronkan transisi sinematik masuk/keluar cutaway Sound Horeg (4 detik close-up)
    const activeCutaway = parallaxOffsetRef.current.cutaway;
    if (activeCutaway?.active) {
      const tl = evaluateCutawayTimeline(nowMs, activeCutaway);
      if (wrapElRef.current) {
        wrapElRef.current.style.opacity = tl.canvas3dOpacity.toFixed(3);
      }
      if (tl.done) {
        parallaxOffsetRef.current.cutaway = null;
        penaltyAudio.setSoundHoregCloseup(false);
        if (wrapElRef.current) wrapElRef.current.style.opacity = '1';
      }
    } else if (wrapElRef.current && wrapElRef.current.style.opacity !== '1') {
      wrapElRef.current.style.opacity = '1';
    }

    // 4. Update Mesh Bola, Bayangan & Garis Speed Streaks Ringan (tanpa motion blur bola)
    const showBallMesh = ball.active || !paradeHitTriggeredRef.current;
    if (ballMeshRef.current) {
      ballMeshRef.current.visible = showBallMesh;
      ballMeshRef.current.position.set(ball.x, ball.y, ball.z);
      ballMeshRef.current.rotation.set(ball.rotX, ball.rotY, ball.rotZ);
    }
    if (ballShadowRef.current) {
      ballShadowRef.current.visible = showBallMesh;
      const h = Math.max(0, ball.y - BALL_RADIUS);
      const sc = Math.max(0.3, 1 - h * 0.22);
      ballShadowRef.current.position.set(ball.x, 0.015, ball.z);
      ballShadowRef.current.scale.set(sc, sc, 1);
      const mat = ballShadowRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0.08, 0.42 * Math.exp(-h * 0.6));
    }

    const ballSpeed = Math.hypot(ball.vx, ball.vy, ball.vz);

    // Garis kecepatan angin dinamis di sekitar bola saat melesat kencang
    const showSpeedStreaks = ball.active && ball.caughtPart === null && ballSpeed > 8.5;
    if (showSpeedStreaks) {
      _velDir.set(ball.vx, ball.vy, ball.vz).normalize();
      _streakQuat.setFromUnitVectors(_upVec, _velDir);
    }
    for (let i = 0; i < SPEED_STREAK_COUNT; i++) {
      const streak = speedStreakRefs.current[i];
      if (!streak) continue;
      if (showSpeedStreaks) {
        const angle = (i / SPEED_STREAK_COUNT) * Math.PI * 2 + tElapsed * 9;
        const r = BALL_RADIUS * 1.35 + (i % 2) * 0.1;
        const backOffset = 0.55 + (i % 3) * 0.22;
        streak.visible = true;
        streak.position.set(
          ball.x + Math.cos(angle) * r - _velDir.x * backOffset,
          ball.y + Math.sin(angle) * r - _velDir.y * backOffset,
          ball.z - _velDir.z * backOffset
        );
        streak.quaternion.copy(_streakQuat);
        streak.scale.set(1, clamp(ballSpeed / 16, 0.7, 1.8), 1);
      } else {
        streak.visible = false;
      }
    }

    // 4b. Update VFX Benturan Tiang Gawang (Percikan + Shockwave)
    const pb = postBurstRef.current;
    if (pb.active) {
      pb.elapsed += realDt;
      const pProg = pb.elapsed / 0.65;
      if (pProg >= 1) {
        pb.active = false;
      } else {
        if (postRingRef.current) {
          postRingRef.current.visible = true;
          postRingRef.current.position.set(pb.x, pb.y, pb.z + 0.08);
          const sc = 0.6 + pProg * 3.4;
          postRingRef.current.scale.setScalar(sc);
          const mat = postRingRef.current.material as THREE.MeshBasicMaterial;
          mat.opacity = (1 - pProg) * 0.92;
        }
        for (let i = 0; i < POST_SPARK_COUNT; i++) {
          const sp = postSparkRefs.current[i];
          if (!sp) continue;
          sp.visible = true;
          const ang = (i / POST_SPARK_COUNT) * Math.PI * 2 + 0.3;
          const spd = 2.8 + (i % 3) * 1.1;
          const sx = pb.x + Math.cos(ang) * spd * pb.elapsed;
          const sy = Math.max(0.05, pb.y + Math.sin(ang) * spd * pb.elapsed - 2.4 * pb.elapsed * pb.elapsed);
          const sz = pb.z + 0.15 + Math.sin(ang * 2) * 0.3 * pb.elapsed;
          sp.position.set(sx, sy, sz);
          sp.scale.setScalar((1 - pProg) * 1.15);
          const mat = sp.material as THREE.MeshBasicMaterial;
          mat.opacity = 1 - pProg;
        }
      }
    }
    if (!pb.active) {
      if (postRingRef.current) postRingRef.current.visible = false;
      for (const sp of postSparkRefs.current) {
        if (sp) sp.visible = false;
      }
    }

    // 4c. Update VFX Tangkapan / Tepisan Kiper (Shockwave + Ledakan Bintang)
    const cb = catchBurstRef.current;
    if (cb.active) {
      cb.elapsed += realDt;
      const cProg = cb.elapsed / 0.72;
      if (cProg >= 1) {
        cb.active = false;
      } else {
        if (catchRingRef.current) {
          catchRingRef.current.visible = true;
          catchRingRef.current.position.set(cb.x, cb.y, cb.z + 0.14);
          const sc = 0.7 + cProg * 3.8;
          catchRingRef.current.scale.setScalar(sc);
          const mat = catchRingRef.current.material as THREE.MeshBasicMaterial;
          mat.opacity = (1 - cProg) * 0.9;
        }
        for (let i = 0; i < CATCH_BURST_COUNT; i++) {
          const sp = catchBurstRefs.current[i];
          if (!sp) continue;
          sp.visible = true;
          const ang = (i / CATCH_BURST_COUNT) * Math.PI * 2;
          const spd = 2.4 + (i % 4) * 0.75;
          sp.position.set(
            cb.x + Math.cos(ang) * spd * cb.elapsed,
            Math.max(0.08, cb.y + Math.sin(ang) * spd * cb.elapsed),
            cb.z + 0.18
          );
          sp.scale.setScalar((1 - cProg) * 1.25);
          const mat = sp.material as THREE.MeshBasicMaterial;
          mat.opacity = 1 - cProg;
        }
      }
    }
    if (!cb.active) {
      if (catchRingRef.current) catchRingRef.current.visible = false;
      for (const sp of catchBurstRefs.current) {
        if (sp) sp.visible = false;
      }
    }

    // 5. Update Garis Panduan Bidikan Bertitik-titik
    const dragParams = aimDragRef.current.active ? aimDragRef.current.params : null;
    if (dragParams && scr === 'playing' && role === 'player_kick') {
      const pts = sampleAimTrajectory(dragParams, AIM_DOT_COUNT);
      const dotColor = getAimPowerColor(dragParams.power);
      for (let i = 0; i < AIM_DOT_COUNT; i++) {
        const dot = aimDotRefs.current[i];
        if (!dot) continue;
        const pt = pts[i];
        if (pt) {
          dot.visible = true;
          dot.position.set(pt.x, pt.y, pt.z);
          const scale = 0.75 + (i / AIM_DOT_COUNT) * 0.48;
          dot.scale.setScalar(scale);
          const mat = dot.material as THREE.MeshBasicMaterial;
          mat.color.set(dotColor);
        } else {
          dot.visible = false;
        }
      }
      if (aimTargetRingRef.current) {
        aimTargetRingRef.current.visible = true;
        aimTargetRingRef.current.position.set(dragParams.targetX, dragParams.targetY, GOAL_Z + 0.06);
        const mat = aimTargetRingRef.current.material as THREE.MeshBasicMaterial;
        mat.color.set(dotColor);
      }
    } else {
      for (let i = 0; i < AIM_DOT_COUNT; i++) {
        const dot = aimDotRefs.current[i];
        if (dot) dot.visible = false;
      }
      if (aimTargetRingRef.current) aimTargetRingRef.current.visible = false;
    }

    // 6. Update Kamera Dinamis (Mode Portrait: bola agak ke bawah, gawang & kiper sedikit turun agar latar lebih lega)
    const aspect = size.width / Math.max(1, size.height);
    const isPortrait = aspect < 0.85;
    const isNarrowPortrait = aspect < 0.62;
    const isShortLandscape = size.height <= 500 && aspect >= 1.3;

    const baseZ = isNarrowPortrait ? 11.6 : isPortrait ? 10.6 : 8.15;
    const baseY = isNarrowPortrait ? 2.5 : isPortrait ? 2.46 : isShortLandscape ? 2.52 : 2.48;
    const baseFov = isNarrowPortrait ? 56 : isPortrait ? 51 : 45;

    let targetCamX = 0;
    let targetCamY = baseY;
    let targetCamZ = baseZ;
    let targetLookX = 0;
    let targetLookY = isNarrowPortrait ? 3.05 : isPortrait ? 2.45 : isShortLandscape ? 0.66 : 0.72;
    let targetLookZ = -6.0;
    let targetFov = baseFov;

    let camLerpRate = 6.5;
    if (scr === 'title') {
      targetCamX = Math.sin(tElapsed * 0.45) * 0.65;
      targetCamY = baseY;
      targetCamZ = baseZ - (isPortrait ? 0.1 : 0.05);
      targetLookX = Math.sin(tElapsed * 0.45) * 0.22;
      targetLookY = isNarrowPortrait ? 2.9 : isPortrait ? 2.35 : isShortLandscape ? 0.62 : 0.68;
      targetLookZ = GOAL_Z;
    } else if (aimDragRef.current.active && dragParams) {
      targetCamX = dragParams.targetX * (isPortrait ? 0.06 : 0.14);
      targetCamZ = baseZ - 0.65;
      targetLookX = dragParams.targetX * (isPortrait ? 0.14 : 0.35);
      targetLookY = isPortrait
        ? (isNarrowPortrait ? 2.85 : 2.3) + dragParams.targetY * 0.1
        : (isShortLandscape ? 1.15 : 1.05) + dragParams.targetY * 0.12;
      targetFov = baseFov - 2.8;
    } else if (activeCutaway?.active) {
      targetCamX = ball.x * 0.35;
      targetCamY = 2.65;
      targetCamZ = -3.4;
      targetLookX = ball.x * 0.55;
      targetLookY = 2.4;
      targetLookZ = -18.0;
      targetFov = baseFov - 6.0;
      camLerpRate = 7.5;
    } else if (
      (ph === 'resolved' || ph === 'caught' || ph === 'flight') &&
      outcomeCamRef.current.mode !== 'none'
    ) {
      const orbitElapsed = Math.max(0, (nowMs - outcomeCamRef.current.startedAtMs) / 1000);
      const orb = computeKeeperOrbitFullShot({
        mode: outcomeCamRef.current.mode,
        keeperWorldX: (puppet.bodyX + (reactionPose?.xOffset ?? 0)) * KEEPER_SCALE,
        keeperWorldZ: KEEPER_Z + (reactionPose?.zOffset ?? 0) * KEEPER_SCALE,
        elapsedSec: orbitElapsed,
        isPortrait,
        isNarrowPortrait,
        orbitDirection: outcomeCamRef.current.orbitDir,
        keeperOffsetY: reactionPose?.bodyYOffset ?? 0,
      });
      targetCamX = orb.camX;
      targetCamY = orb.camY;
      targetCamZ = orb.camZ;
      targetLookX = orb.lookX;
      targetLookY = orb.lookY;
      targetLookZ = orb.lookZ;
      targetFov = orb.fov;
      camLerpRate = 4.6;
    } else if (ph === 'flight' || ph === 'caught' || ph === 'resolved') {
      const progress = clamp((BALL_START_Z - ball.z) / (BALL_START_Z - GOAL_Z), 0, 1);
      const panDamp = isPortrait ? 0.35 : 1.0;
      targetCamX = ball.x * 0.35 * panDamp;
      targetCamY = baseY - 0.18 + progress * 0.15;
      targetCamZ = baseZ - progress * (isPortrait ? 2.2 : 3.4) - (camSt.slowMoRemaining > 0 ? 1.0 : 0);
      targetLookX = ball.x * 0.52 * panDamp;
      targetLookY = isPortrait
        ? clamp(ball.y * 0.4 + (isNarrowPortrait ? 2.45 : 2.0), 1.9, 3.15)
        : clamp(ball.y * 0.45 + 0.85, 0.9, 2.2);
      targetLookZ = GOAL_Z;
      targetFov = camSt.slowMoRemaining > 0 ? baseFov - 4.2 : baseFov - progress * 2.0;
    } else if (role === 'ai_kick') {
      targetCamZ = baseZ - (isPortrait ? 0.1 : 0.2);
      targetLookX = puppet.bodyX * KEEPER_SCALE * (isPortrait ? 0.08 : 0.14);
    }

    const camAlpha = 1 - Math.exp(-camLerpRate * realDt);
    camSt.posX += (targetCamX - camSt.posX) * camAlpha;
    camSt.posY += (targetCamY - camSt.posY) * camAlpha;
    camSt.posZ += (targetCamZ - camSt.posZ) * camAlpha;
    camSt.lookX += (targetLookX - camSt.lookX) * camAlpha;
    camSt.lookY += (targetLookY - camSt.lookY) * camAlpha;
    camSt.lookZ += (targetLookZ - camSt.lookZ) * camAlpha;
    camSt.fov += (targetFov - camSt.fov) * camAlpha;

    camSt.trauma = Math.max(0, camSt.trauma - realDt * 1.8);
    const shake = camSt.trauma * camSt.trauma * 0.24;
    const shakeX = Math.sin(tElapsed * 47) * shake;
    const shakeY = Math.cos(tElapsed * 53) * shake;

    camera.position.set(camSt.posX + shakeX, camSt.posY + shakeY, camSt.posZ);
    camera.lookAt(camSt.lookX, camSt.lookY, camSt.lookZ);
    if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - camSt.fov) > 0.05) {
      camera.fov = camSt.fov;
      camera.updateProjectionMatrix();
    }

    // Proyeksi posisi kepala kiper 3D ke koordinat layar untuk balon notifikasi bergantian
    const headLocalX = puppet.bodyX + (reactionPose?.xOffset ?? 0) - Math.sin(puppet.bodyAngle) * 1.48;
    const headLocalY = puppet.bodyY + Math.cos(puppet.bodyAngle) * 1.48;
    const headLocalZ = (reactionPose?.zOffset ?? 0) + 0.16;
    _headProjVec
      .set(headLocalX * KEEPER_SCALE, headLocalY * KEEPER_SCALE, KEEPER_Z + headLocalZ * KEEPER_SCALE)
      .project(camera);
    if (_headProjVec.z >= -1 && _headProjVec.z <= 1) {
      const hx = clamp((_headProjVec.x * 0.5 + 0.5) * size.width, 20, Math.max(21, size.width - 20));
      const hy = clamp((-_headProjVec.y * 0.5 + 0.5) * size.height, 24, Math.max(25, size.height - 24));
      if (
        Math.abs(hx - lastHeadCssRef.current.x) > 0.4 ||
        Math.abs(hy - lastHeadCssRef.current.y) > 0.4
      ) {
        lastHeadCssRef.current.x = hx;
        lastHeadCssRef.current.y = hy;
        document.documentElement.style.setProperty('--keeper-head-x', `${hx.toFixed(1)}px`);
        document.documentElement.style.setProperty('--keeper-head-y', `${hy.toFixed(1)}px`);
      }
    }

    parallaxOffsetRef.current.x = camSt.posX * 0.8 + camSt.lookX * 0.4;
    parallaxOffsetRef.current.y = camSt.posY - baseY;
    parallaxOffsetRef.current.zoom = clamp((baseZ - camSt.posZ) / 5.0, 0, 1);

    if (wrapElRef.current && nowMs - camSt.lastDomAttrMs > 100) {
      camSt.lastDomAttrMs = nowMs;
      wrapElRef.current.dataset.ballX = ball.x.toFixed(2);
      wrapElRef.current.dataset.ballY = ball.y.toFixed(2);
      wrapElRef.current.dataset.ballZ = ball.z.toFixed(2);
      wrapElRef.current.dataset.keeperX = (puppet.bodyX * KEEPER_SCALE).toFixed(2);
      wrapElRef.current.dataset.keeperY = (puppet.bodyY * KEEPER_SCALE).toFixed(2);
      if (lastHeadCssRef.current.x >= 0) {
        wrapElRef.current.dataset.keeperHeadX = lastHeadCssRef.current.x.toFixed(1);
        wrapElRef.current.dataset.keeperHeadY = lastHeadCssRef.current.y.toFixed(1);
      }
      wrapElRef.current.dataset.aiming = aimDragRef.current.active ? '1' : '0';
      wrapElRef.current.dataset.emotion = keeperReactionRef.current.emotion;
      wrapElRef.current.dataset.emotionVariant = String(keeperReactionRef.current.variant);
      wrapElRef.current.dataset.camMode = activeCutaway?.active
        ? 'cutaway'
        : outcomeCamRef.current.mode !== 'none'
          ? outcomeCamRef.current.mode
          : 'normal';
      wrapElRef.current.dataset.catchStyle = ball.catchStyle ?? 'none';
      wrapElRef.current.dataset.keeperSuperSpeed = keeperSuperSpeedRef.current ? '1' : '0';
      const pk = playerKeeperRef.current;
      const activePlayerStunt =
        pk.saltoElapsed !== null
          ? 'salto'
          : pk.lieMode !== 0
            ? 'lie'
            : pk.keysDown.has('KeyF') || pk.virtualKeysDown.has('KeyF')
              ? 'silly_antics'
              : pk.crossbarMode;
      wrapElRef.current.dataset.keeperStunt =
        role === 'player_kick' ? keeperAiMemoryRef.current.stuntMode : activePlayerStunt;
    }
  });

  const ppu = GOALKEEPER_RIG_CONFIG.pixelsPerUnit;
  const bodyW = GOALKEEPER_RIG_CONFIG.body.widthPx / ppu;
  const bodyH = GOALKEEPER_RIG_CONFIG.body.heightPx / ppu;

  return (
    <>

      {/* Lapangan Rumput & Garis Penalti Datar Gaya 2D */}
      <mesh position={[0, 0, -2.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[28, 26]} />
        <meshBasicMaterial ref={pitchMatRef} map={pitchTex} toneMapped={false} />
      </mesh>

      {/* Papan Iklan Flat 2D Bertepi Tinta di Belakang Gawang */}
      <group position={[0, 0.44, GOAL_Z - 2.8]}>
        {[-6.6, -2.2, 2.2, 6.6].map((bx, idx) => (
          <group key={bx} position={[bx, 0, 0]}>
            {/* Bayangan Datar 2D di Rumput */}
            <mesh position={[0, -0.42, 0.05]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
              <planeGeometry args={[4.26, 0.36]} />
              <meshBasicMaterial
                color="#15803D"
                transparent
                opacity={0.38}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>

            {/* Badan Papan dengan Tekstur Sponsor Flat Design */}
            <mesh position={[0, 0, 0.025]}>
              <planeGeometry args={[4.2, 0.88]} />
              <meshBasicMaterial map={boardTexs[idx]} toneMapped={false} />
            </mesh>

            {/* Kotak Frame Papan Belakang Bertepi Tinta #0F172A (offset Z di belakang bidang bergambar untuk mencegah Z-fighting) */}
            <mesh position={[0, 0, -0.04]}>
              <boxGeometry args={[4.26, 0.94, 0.08]} />
              <meshBasicMaterial color="#0F172A" toneMapped={false} />
            </mesh>

            {/* Bingkai Top Edge Putih Flat */}
            <mesh position={[0, 0.48, -0.02]}>
              <boxGeometry args={[4.28, 0.06, 0.12]} />
              <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Bendera Sudut Flat Design Bertepi Tinta #0F172A */}
      {[-10.5, 10.5].map((fx) => (
        <group key={fx} position={[fx, 0, GOAL_Z]}>
          {/* Dudukan Dasar Hitam */}
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
            <circleGeometry args={[0.16, 16]} />
            <meshBasicMaterial color="#0F172A" toneMapped={false} />
          </mesh>

          {/* Tiang Bendera Putih Kotak Flat + Outline Tinta */}
          <group position={[0, 0.72, 0]}>
            <mesh>
              <boxGeometry args={[0.07, 1.44, 0.07]} />
              <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.11, 1.48, 0.11]} />
              <meshBasicMaterial color="#0F172A" side={THREE.BackSide} toneMapped={false} />
            </mesh>
            {/* Bola Emas di Ujung Tiang */}
            <mesh position={[0, 0.76, 0]}>
              <sphereGeometry args={[0.08, 12, 12]} />
              <meshBasicMaterial color="#FACC15" toneMapped={false} />
            </mesh>
          </group>

          {/* Pennant / Bendera Flat Design Merah-Kuning Bertepi Tinta */}
          <group position={[fx < 0 ? 0.28 : -0.28, 1.25, 0]}>
            <mesh position={[0, 0, -0.012]}>
              <boxGeometry args={[0.56, 0.38, 0.014]} />
              <meshBasicMaterial color="#0F172A" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.52, 0.34, 0.018]} />
              <meshBasicMaterial color="#FB7185" toneMapped={false} />
            </mesh>
            <mesh position={[fx < 0 ? -0.14 : 0.14, 0, 0]}>
              <boxGeometry args={[0.09, 0.34, 0.022]} />
              <meshBasicMaterial color="#FACC15" toneMapped={false} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Gawang 3D Bergaya 2D + Jaring Reaktif */}
      <ReactiveGoalAssembly ballRef={ballRef} maxAnisotropy={maxAnisotropy} />

      {/* Kiper Wayang Kertas Tersambung */}
      <group position={[0, 0, KEEPER_Z]} scale={[KEEPER_SCALE, KEEPER_SCALE, KEEPER_SCALE]}>
        <mesh
          ref={keeperContactShadowRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[GOALKEEPER_RIG_CONFIG.body.baseWorldX, 0.015, -0.05]}
          scale={[1, 0.3, 1]}
          renderOrder={1}
        >
          <planeGeometry args={[2.1, 2.1]} />
          <meshBasicMaterial
            map={contactShadowTex}
            transparent
            opacity={0.3}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        <group
          ref={keeperBodyGroupRef}
          position={[
            GOALKEEPER_RIG_CONFIG.body.baseWorldX,
            GOALKEEPER_RIG_CONFIG.body.baseWorldY,
            0,
          ]}
        >
          <PaperPartMesh
            textureUrl={GOALKEEPER_RIG_CONFIG.body.textureUrl}
            widthWorld={bodyW}
            heightWorld={bodyH}
            thickness={GOALKEEPER_RIG_CONFIG.paperThickness}
            shadowOpacity={0.08}
            onTextureReady={() => invalidate()}
          />

          {/* Efek Mood Komik Simple di atas/samping kepala kiper (counter-rotated agar tetap tegak) */}
          <group ref={keeperMoodAnchorRef} position={[0, 0, 0]}>
            <group ref={comicSparkleGroupRef} position={[0, 1.95, 0.22]} visible={false}>
              {Array.from({ length: COMIC_SPARKLE_COUNT }).map((_, idx) => {
                const ang = (idx / COMIC_SPARKLE_COUNT) * Math.PI * 2;
                return (
                  <mesh key={idx} position={[Math.cos(ang) * 0.52, Math.sin(ang) * 0.24, 0]}>
                    <planeGeometry args={[0.3, 0.3]} />
                    <meshBasicMaterial
                      map={comicMoods.sparkle}
                      transparent
                      depthWrite={false}
                      toneMapped={false}
                    />
                  </mesh>
                );
              })}
            </group>

            <mesh ref={comicTearsRef} position={[0, 1.05, 0.24]} visible={false}>
              <planeGeometry args={[0.72, 0.5]} />
              <meshBasicMaterial
                map={comicMoods.tears}
                transparent
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>

            <mesh ref={comicGloomRef} position={[0.5, 1.98, 0.22]} visible={false}>
              <planeGeometry args={[0.52, 0.44]} />
              <meshBasicMaterial
                map={comicMoods.gloom}
                transparent
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>

            <mesh ref={comicNoteRef} position={[-0.62, 1.88, 0.22]} visible={false}>
              <planeGeometry args={[0.42, 0.42]} />
              <meshBasicMaterial
                map={comicMoods.musicNote}
                transparent
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          </group>

          {LIMB_IDS.map((limbId) => {
            const limb = GOALKEEPER_RIG_CONFIG.limbs[limbId];
            const jointPos = computeBodyJointLocalPos(
              limb.attachPx,
              GOALKEEPER_RIG_CONFIG.body.widthPx,
              GOALKEEPER_RIG_CONFIG.body.heightPx,
              limb.zOffset,
              ppu
            );
            const meshOffset = computeLimbMeshOffset(
              limb.pivotPx,
              limb.widthPx,
              limb.heightPx,
              ppu
            );

            if (limbId === 'tanganKiri' || limbId === 'tanganKanan') {
              return (
                <group
                  key={limbId}
                  ref={(el) => {
                    limbGroupRefs.current[limbId] = el;
                  }}
                  position={jointPos}
                >
                  <ArticulatedArmMesh
                    armId={limbId}
                    textureUrl={limb.textureUrl}
                    widthPx={limb.widthPx}
                    heightPx={limb.heightPx}
                    pivotPx={limb.pivotPx}
                    ppu={ppu}
                    thickness={GOALKEEPER_RIG_CONFIG.paperThickness}
                    elbowGroupRef={(el) => {
                      elbowGroupRefs.current[limbId] = el;
                    }}
                    onTextureReady={() => invalidate()}
                  />
                </group>
              );
            }

            return (
              <group
                key={limbId}
                ref={(el) => {
                  limbGroupRefs.current[limbId] = el;
                }}
                position={jointPos}
              >
                <PaperPartMesh
                  textureUrl={limb.textureUrl}
                  widthWorld={limb.widthPx / ppu}
                  heightWorld={limb.heightPx / ppu}
                  thickness={GOALKEEPER_RIG_CONFIG.paperThickness}
                  position={meshOffset}
                  shadowOpacity={0.14}
                  onTextureReady={() => invalidate()}
                />
              </group>
            );
          })}
        </group>

        {/* Garis Kecepatan Angin (Speed Lines Komik Ringan, tanpa motion blur berat) */}
        {Array.from({ length: KEEPER_SPEED_LINE_COUNT }).map((_, i) => (
          <mesh
            key={`keeper-speed-${i}`}
            ref={(el) => {
              keeperSpeedLineRefs.current[i] = el;
            }}
            visible={false}
            renderOrder={3}
          >
            <planeGeometry args={[1.65, 0.12]} />
            <meshBasicMaterial
              color={i % 2 === 0 ? '#FFFFFF' : '#7DD3FC'}
              transparent
              opacity={0.74}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>

      {/* Bola Sepak Pola Asli Flat Graphic Design (selalu cerah tanpa filter pencahayaan waktu) */}
      <mesh ref={ballMeshRef} position={[0, BALL_RADIUS, BALL_START_Z]}>
        <sphereGeometry args={[BALL_RADIUS, 32, 24]} />
        <meshBasicMaterial
          map={ballTex}
          toneMapped={false}
        />
      </mesh>

      <mesh
        ref={ballShadowRef}
        position={[0, 0.015, BALL_START_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={1}
      >
        <planeGeometry args={[0.74, 0.74]} />
        <meshBasicMaterial
          map={contactShadowTex}
          transparent
          opacity={0.42}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Garis Kecepatan Angin (Speed Streaks) di belakang bola */}
      {Array.from({ length: SPEED_STREAK_COUNT }).map((_, i) => (
        <mesh
          key={`streak-${i}`}
          ref={(el) => {
            speedStreakRefs.current[i] = el;
          }}
          visible={false}
        >
          <cylinderGeometry args={[0.014, 0.004, 0.95, 6]} />
          <meshBasicMaterial
            color={i % 2 === 0 ? '#38BDF8' : '#FFFFFF'}
            transparent
            opacity={0.75}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* VFX Benturan Tiang Gawang: Cincin Gelombang + Percikan */}
      <mesh ref={postRingRef} visible={false}>
        <ringGeometry args={[0.24, 0.36, 28]} />
        <meshBasicMaterial color="#F59E0B" side={THREE.DoubleSide} transparent opacity={0.9} depthWrite={false} />
      </mesh>
      {Array.from({ length: POST_SPARK_COUNT }).map((_, i) => (
        <mesh
          key={`post-spark-${i}`}
          ref={(el) => {
            postSparkRefs.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.075, 8, 8]} />
          <meshBasicMaterial
            color={i % 2 === 0 ? '#FEF08A' : '#FB7185'}
            transparent
            opacity={0.95}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* VFX Tangkapan / Tepisan Kiper: Cincin Perisai + Bintang */}
      <mesh ref={catchRingRef} visible={false}>
        <ringGeometry args={[0.26, 0.42, 28]} />
        <meshBasicMaterial color="#34D399" side={THREE.DoubleSide} transparent opacity={0.9} depthWrite={false} />
      </mesh>
      {Array.from({ length: CATCH_BURST_COUNT }).map((_, i) => (
        <mesh
          key={`catch-burst-${i}`}
          ref={(el) => {
            catchBurstRefs.current[i] = el;
          }}
          visible={false}
        >
          <octahedronGeometry args={[0.085, 0]} />
          <meshBasicMaterial
            color={i % 2 === 0 ? '#FBBF24' : '#34D399'}
            transparent
            opacity={0.95}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Titik Panduan Bidikan */}
      {Array.from({ length: AIM_DOT_COUNT }).map((_, i) => (
        <mesh
          key={`aim-dot-${i}`}
          ref={(el) => {
            aimDotRefs.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.068, 10, 10]} />
          <meshBasicMaterial color="#22C55E" />
        </mesh>
      ))}

      {/* Cincin Target di Bidang Gawang */}
      <mesh ref={aimTargetRingRef} visible={false}>
        <ringGeometry args={[0.22, 0.32, 24]} />
        <meshBasicMaterial color="#22C55E" side={THREE.DoubleSide} transparent opacity={0.88} />
      </mesh>

      {/* Cincin Persiapan Tendangan AI */}
      <mesh
        ref={aiTelegraphRingRef}
        position={[0, 0.025, BALL_START_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[0.32, 0.45, 24]} />
        <meshBasicMaterial color="#FB7185" side={THREE.DoubleSide} transparent opacity={0.85} />
      </mesh>
    </>
  );
}

export function PenaltyCanvas(props: PenaltyCanvasProps) {
  const [contextLost, setContextLost] = useState(false);
  const wrapElRef = useRef<HTMLDivElement | null>(null);

  return (
    <div
      ref={wrapElRef}
      data-testid="penalty-canvas-wrap"
      className="relative z-10 h-full w-full select-none touch-none bg-transparent"
    >
      {contextLost ? (
        <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
          <img
            src={GOALKEEPER_RIG_CONFIG.body.textureUrl}
            alt="Kiper Wayang"
            className="mb-3 max-h-56 object-contain"
          />
          <p className="text-sm font-semibold text-slate-800">
            Memuat ulang tampilan stadion 3D...
          </p>
        </div>
      ) : (
        <Canvas
          frameloop={props.isSoftwareGl ? 'demand' : 'always'}
          dpr={props.isSoftwareGl ? 1 : [1, 1.5]}
          shadows={false}
          camera={{
            fov: 45,
            near: 0.1,
            far: 80,
            position: [0, 2.15, 7.8],
          }}
          gl={{
            antialias: !props.isSoftwareGl,
            alpha: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.NoToneMapping,
            preserveDrawingBuffer: true,
          }}
          onCreated={({ gl }) => {
            gl.outputColorSpace = THREE.SRGBColorSpace;
            gl.toneMapping = THREE.NoToneMapping;
            gl.setClearColor(0x000000, 0);

            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setContextLost(true);
            });
            gl.domElement.addEventListener('webglcontextrestored', () => {
              setContextLost(false);
            });
          }}
        >
          <PenaltyStageContent {...props} wrapElRef={wrapElRef} />
        </Canvas>
      )}
    </div>
  );
}
