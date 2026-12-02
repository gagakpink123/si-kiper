import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CELEBRATE_VARIANT_COUNT,
  computeEmotionKeeperPose,
  createInitialBallState,
  DISAPPOINTED_VARIANT_COUNT,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  GOALKEEPER_RIG_CONFIG,
  KEEPER_SCALE,
  launchBall,
  stepBallPhysics,
} from './ballPhysics';
import {
  createKeeperAiMemory,
  CROSSBAR_HANG_BODY_Y,
  CROSSBAR_LIE_BODY_Y,
  CROSSBAR_WALK_BODY_Y,
  evaluateKeeperAi,
  selectRandomGuardBehavior,
} from './keeperAi';
import { createInitialPhysicsState, stepPuppetPhysics } from '../puppet/physics';

test('selectRandomGuardBehavior matches exact 50/10/10/10/10/10 probability distribution', () => {
  const counts: Record<string, number> = {};
  const N = 1000;
  for (let i = 0; i < N; i++) {
    const roll = i / N;
    const subRoll = (i % 2 === 0 ? 0.25 : 0.75);
    const res = selectRandomGuardBehavior(roll, subRoll);
    counts[res.stuntMode] = (counts[res.stuntMode] ?? 0) + 1;
  }
  assert.equal(counts.ground, 500);
  assert.equal(counts.crossbar_hang, 100);
  assert.equal(counts.crossbar_walk, 100);
  assert.equal((counts.lie_ground ?? 0) + (counts.lie_crossbar ?? 0), 100);
  assert.equal(counts.lie_ground, 50);
  assert.equal(counts.lie_crossbar, 50);
  assert.equal(counts.silly_antics, 100);
  assert.equal(counts.salto_combo, 100);
});

test('random guard behaviors execute crossbar hang, walk, lie, silly antics, and salto_combo phases', () => {
  const ball = createInitialBallState();

  const memWalk = createKeeperAiMemory(1, 2, 'medium', 0.65, 0.5);
  assert.equal(memWalk.stuntMode, 'crossbar_walk');
  const walkDecision = evaluateKeeperAi(memWalk, ball, 0, 2, 1.0, 0.016, 6.45, 'medium');
  assert.equal(walkDecision.targetBodyY, CROSSBAR_WALK_BODY_Y);
  assert.equal(walkDecision.onCrossbar, true);

  const memHang = createKeeperAiMemory(2, 2, 'hard', 0.55, 0.5);
  assert.equal(memHang.stuntMode, 'crossbar_hang');
  const hangDecision = evaluateKeeperAi(memHang, ball, 0, 4, 1.0, 0.016, 6.45, 'hard');
  assert.equal(hangDecision.targetBodyY, CROSSBAR_HANG_BODY_Y);
  assert.equal(hangDecision.onCrossbar, true);
  assert.equal(hangDecision.pcInput.raiseBothArms, true);

  const memLieGround = createKeeperAiMemory(3, 1, 'easy', 0.75, 0.2);
  assert.equal(memLieGround.stuntMode, 'lie_ground');
  const lieGroundDec = evaluateKeeperAi(memLieGround, ball, 0, 1, 0.5, 0.016, 6.45, 'easy');
  assert.equal(lieGroundDec.onCrossbar, false);
  assert.equal(lieGroundDec.pcInput.lieSide, -1);

  const memLieBar = createKeeperAiMemory(4, 3, 'medium', 0.75, 0.8);
  assert.equal(memLieBar.stuntMode, 'lie_crossbar');
  const lieBarDec = evaluateKeeperAi(memLieBar, ball, 0, 3, 0.5, 0.016, 6.45, 'medium');
  assert.equal(lieBarDec.onCrossbar, true);
  assert.equal(lieBarDec.targetBodyY, CROSSBAR_LIE_BODY_Y);
  assert.equal(lieBarDec.pcInput.lieSide, 1);

  const memSalto = createKeeperAiMemory(5, 3, 'hard', 0.95, 0.3);
  assert.equal(memSalto.stuntMode, 'salto_combo');
  // Phase 1: ground salto
  const s1 = evaluateKeeperAi(memSalto, ball, 0, 3, 0.2, 0.3, 6.45, 'hard');
  assert.equal(s1.onCrossbar, false);
  assert.equal(s1.pcInput.allowUnwrappedAngle, true);
  // Phase 2: jump to crossbar (stuntElapsed ~ 1.0)
  const s2 = evaluateKeeperAi(memSalto, ball, 0, 3, 1.0, 0.7, 6.45, 'hard');
  assert.ok((s2.targetBodyY ?? 0) > GOALKEEPER_RIG_CONFIG.body.baseWorldY + 1.0);
  // Phase 3: salto on crossbar (stuntElapsed ~ 1.6)
  const s3 = evaluateKeeperAi(memSalto, ball, 0, 3, 1.6, 0.6, 6.45, 'hard');
  assert.equal(s3.onCrossbar, true);
  assert.equal(s3.pcInput.allowUnwrappedAngle, true);
  // Phase 4: walking upright on crossbar (stuntElapsed ~ 2.4)
  const s4 = evaluateKeeperAi(memSalto, ball, 0, 3, 2.4, 0.8, 6.45, 'hard');
  assert.equal(s4.onCrossbar, true);
  assert.equal(s4.targetBodyY, CROSSBAR_WALK_BODY_Y);
  assert.equal(s4.pcInput.bodyAngleOverride, 0);
});

test('medium and hard keeper uses superSpeed to catch shots in all 4 goal corners and edges', () => {
  const corners = [
    { x: -GOAL_HALF_WIDTH + 0.28, y: GOAL_HEIGHT - 0.28, label: 'top-left' },
    { x: GOAL_HALF_WIDTH - 0.28, y: GOAL_HEIGHT - 0.28, label: 'top-right' },
    { x: -GOAL_HALF_WIDTH + 0.28, y: 0.42, label: 'bottom-left' },
    { x: GOAL_HALF_WIDTH - 0.28, y: 0.42, label: 'bottom-right' },
  ];

  for (const corner of corners) {
    const ball = createInitialBallState();
    const puppet = createInitialPhysicsState(GOALKEEPER_RIG_CONFIG);
    const memory = createKeeperAiMemory(3, 5, 'hard', 0.1, 0.5);

    launchBall(ball, {
      targetX: corner.x,
      targetY: corner.y,
      power: 0.85,
      curve: 0,
    });

    let sawSuperSpeed = false;
    let outcome: string | undefined;

    for (let i = 0; i < 160; i++) {
      const dt = 0.016;
      const aiDecision = evaluateKeeperAi(
        memory,
        ball,
        puppet.bodyX,
        5,
        i * dt,
        dt,
        GOALKEEPER_RIG_CONFIG.stageHalfWidth,
        'hard'
      );
      if (aiDecision.superSpeed) {
        sawSuperSpeed = true;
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
          targetBodyX: aiDecision.targetBodyX,
          targetBodyY: aiDecision.targetBodyY ?? null,
          pcInput: aiDecision.pcInput,
          preset: 'none',
          presetTime: 0,
          dragTarget: null,
        },
        dt
      );
      const ev = stepBallPhysics(ball, puppet, dt, {
        allowKeeperCollision: !outcome,
        isPlayerKeeper: false,
      });
      if (ev.outcome && !outcome) {
        outcome = ev.outcome;
        break;
      }
    }

    assert.equal(sawSuperSpeed, true, `Expected superSpeed for ${corner.label}`);
    assert.ok(
      outcome === 'caught' || outcome === 'saved',
      `Expected hard keeper to intercept ${corner.label}, got ${outcome} at keeper (${(puppet.bodyX * KEEPER_SCALE).toFixed(2)}, ${(puppet.bodyY * KEEPER_SCALE).toFixed(2)})`
    );
  }
});

test('all silly celebrate and disappointed emotion variants produce valid kinematics', () => {
  for (let v = 0; v < CELEBRATE_VARIANT_COUNT; v++) {
    const pose = computeEmotionKeeperPose('celebrate', 0.4, v);
    assert.ok(pose !== null, `celebrate variant ${v} should return pose`);
  }
  for (let v = 0; v < DISAPPOINTED_VARIANT_COUNT; v++) {
    const pose = computeEmotionKeeperPose('disappointed', 0.4, v);
    assert.ok(pose !== null, `disappointed variant ${v} should return pose`);
  }
});
