import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialPhysicsState,
  PC_JUMP_DURATION,
  stepPuppetPhysics,
} from '../puppet/physics';
import { computeLowestPuppetY } from '../puppet/rigConfig';
import {
  BALL_RADIUS,
  CELEBRATE_VARIANT_COUNT,
  computeCatchKeeperPose,
  computeEmotionKeeperPose,
  computeWayangHitCapsules,
  createInitialBallState,
  DISAPPOINTED_VARIANT_COUNT,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  GOAL_Z,
  GOALKEEPER_RIG_CONFIG,
  KEEPER_Z,
  launchBall,
  releaseCaughtBall,
  sampleAimTrajectory,
  selectCatchStyle,
  stepBallPhysics,
} from './ballPhysics';

test('aim trajectory arrives near requested goal target with curve', () => {
  const pts = sampleAimTrajectory(
    { targetX: 2.2, targetY: 1.8, power: 0.78, curve: 0.5 },
    20
  );
  const last = pts[pts.length - 1];
  assert.ok(Math.abs(last.z - GOAL_Z) < 0.01);
  assert.ok(Math.abs(last.x - 2.2) < 0.08);
  assert.ok(Math.abs(last.y - 1.8) < 0.08);
});

test('ball scores goal, stays in net, drops to ground and settles', () => {
  const ball = createInitialBallState();
  const puppet = createInitialPhysicsState(GOALKEEPER_RIG_CONFIG);
  puppet.bodyX = 5.0;

  launchBall(ball, { targetX: -2.5, targetY: 1.4, power: 0.85, curve: 0 });

  let outcome: string | undefined;
  for (let i = 0; i < 360; i++) {
    const ev = stepBallPhysics(ball, puppet, 0.016, {
      allowKeeperCollision: true,
      isPlayerKeeper: false,
    });
    if (ev.outcome && !outcome) {
      outcome = ev.outcome;
    }
  }
  assert.equal(outcome, 'goal');
  assert.equal(ball.inGoalNet, true);
  assert.ok(ball.z <= GOAL_Z, 'Ball inside net must stay behind goal line');
  assert.equal(ball.isSettled, true);
  assert.equal(ball.vx, 0);
  assert.equal(ball.vz, 0);
  assert.ok(Math.abs(ball.y - BALL_RADIUS) < 0.02);
});

test('ball is caught or saved when hitting Wayang keeper arms', () => {
  const ball = createInitialBallState();
  const puppet = createInitialPhysicsState(GOALKEEPER_RIG_CONFIG);
  puppet.limbs.tanganKanan.angle = 0.25;

  const capsules = computeWayangHitCapsules(puppet);
  const arm = capsules.find((c) => c.part === 'tanganKanan')!;
  const targetX = arm.ax + (arm.bx - arm.ax) * 0.78;
  const targetY = arm.ay + (arm.by - arm.ay) * 0.78;

  launchBall(ball, { targetX, targetY, power: 0.55, curve: 0 });

  let outcome: string | undefined;
  for (let i = 0; i < 120; i++) {
    const ev = stepBallPhysics(ball, puppet, 0.012, {
      allowKeeperCollision: true,
      isPlayerKeeper: true,
      catchStyleRoll: 0.2,
    });
    if (ev.outcome) {
      outcome = ev.outcome;
      break;
    }
  }
  assert.equal(outcome, 'caught');

  const prevZ = ball.z;
  stepBallPhysics(ball, puppet, 0.016, {
    allowKeeperCollision: true,
    isPlayerKeeper: true,
  });
  assert.ok(
    Math.abs(ball.z - (KEEPER_Z + 0.24)) < 0.05 ||
    Math.abs(ball.z - (KEEPER_Z + 0.18)) < 0.05
  );
  assert.equal(ball.z, prevZ);
});

test('ball hitting keeper body without hand catch bounces down to grass and settles', () => {
  const ball = createInitialBallState();
  const puppet = createInitialPhysicsState(GOALKEEPER_RIG_CONFIG);
  const bodyCap = computeWayangHitCapsules(puppet).find((c) => c.part === 'body')!;

  launchBall(ball, {
    targetX: bodyCap.ax,
    targetY: (bodyCap.ay + bodyCap.by) * 0.5,
    power: 0.7,
    curve: 0,
  });

  let outcome: string | undefined;
  let groundBounces = 0;
  for (let i = 0; i < 360; i++) {
    const ev = stepBallPhysics(ball, puppet, 0.014, {
      allowKeeperCollision: !outcome,
      isPlayerKeeper: true,
      catchStyleRoll: 0.71, // head_butt -> body bounce deflection
    });
    if (ev.outcome && !outcome) outcome = ev.outcome;
    if (ev.bouncedGround) groundBounces++;
  }
  assert.equal(outcome, 'saved');
  assert.ok(groundBounces >= 1, 'Deflected ball must bounce on grass');
  assert.equal(ball.isSettled, true);
  assert.equal(ball.vx, 0);
  assert.equal(ball.vz, 0);
});

test('ball detects goalpost hit, bounces repeatedly under gravity, rolls and stops', () => {
  const ball = createInitialBallState();
  const puppet = createInitialPhysicsState(GOALKEEPER_RIG_CONFIG);
  puppet.bodyX = 5.0;

  launchBall(ball, {
    targetX: -GOAL_HALF_WIDTH,
    targetY: GOAL_HEIGHT * 0.5,
    power: 0.8,
    curve: 0,
  });

  let outcome: string | undefined;
  let groundBounces = 0;
  for (let i = 0; i < 420; i++) {
    const ev = stepBallPhysics(ball, puppet, 0.016, {
      allowKeeperCollision: false,
      isPlayerKeeper: false,
    });
    if (ev.outcome && !outcome) {
      outcome = ev.outcome;
      assert.ok(ball.vz > 0, 'Ball should bounce back toward field after hitting post');
    }
    if (ev.bouncedGround) {
      groundBounces++;
    }
  }
  assert.equal(outcome, 'post');
  assert.ok(ball.postHitPoint !== null);
  assert.ok(groundBounces >= 1, 'Post-rebound ball must bounce on grass');
  assert.equal(ball.isSettled, true);
  assert.equal(ball.vx, 0);
  assert.equal(ball.vz, 0);
  assert.ok(Math.abs(ball.y - BALL_RADIUS) < 0.01);
});

test('selectCatchStyle follows 60/10/3/5/5/3/14% weighted distribution', () => {
  const counts: Record<string, number> = {};
  const N = 1000;
  for (let i = 0; i < N; i++) {
    const style = selectCatchStyle(i / N);
    counts[style] = (counts[style] ?? 0) + 1;
  }
  assert.equal(counts.two_hands_clamp, 600);
  assert.equal(counts.body_trap, 100);
  assert.equal(counts.head_butt, 30);
  assert.equal(counts.two_legs_clamp, 50);
  assert.equal(counts.post_limb_pin, 50);
  assert.equal(counts.post_head_pin, 30);
  assert.equal(counts.silly_trick, 140);
});

test('catch poses and all 8 celebrate / 6 disappointed silly emotions work without upside-down freeze', () => {
  const postPin = computeCatchKeeperPose('post_head_pin', 1, 0, 0.5);
  assert.ok(postPin.targetBodyX !== null && postPin.targetBodyX > 0);
  assert.ok((postPin.pose.bodyAngle ?? 0) < 0);

  const silly1 = computeCatchKeeperPose('silly_trick', -1, 1, 0.5);
  assert.ok(Math.abs(silly1.pose.bodyAngle ?? 0) < 1.6, 'silly_trick variant 1 must not freeze upside-down');

  const legs = computeCatchKeeperPose('two_legs_clamp', -1, 0, 0.5);
  assert.ok((legs.pose.kakiKiri ?? 0) > 0 && (legs.pose.kakiKanan ?? 0) < 0);

  const celJoget = computeEmotionKeeperPose('celebrate', 0.3, 0);
  assert.ok((celJoget?.hopVelocity ?? 0) > 0);

  const celWalk = computeEmotionKeeperPose('celebrate', 0.5, 1);
  assert.ok((celWalk?.zOffset ?? 0) > 0);

  const celSalto = computeEmotionKeeperPose('celebrate', 0.4, 2);
  assert.ok(celSalto !== null);
  assert.ok((celSalto.bodyYOffset ?? 0) > 0.5);
  assert.equal(celSalto.allowUnwrappedAngle, true);
  assert.ok(Math.abs(celSalto.xOffset ?? 0) > 0.5);

  const celHop = computeEmotionKeeperPose('celebrate', 0.3, 3);
  assert.ok((celHop?.hopVelocity ?? 0) > 5);

  const celLie = computeEmotionKeeperPose('celebrate', 0.3, 7);
  assert.ok(celLie !== null && (celLie.bodyYOffset ?? 0) < -1.0);

  const celSway = computeEmotionKeeperPose('celebrate', 0.25, 8);
  assert.ok(celSway !== null && Math.abs(celSway.bodyAngle ?? 0) > 0.1);
  assert.ok((celSway.bodyYOffset ?? 0) > -0.3 && (celSway.bodyYOffset ?? 0) <= 0);

  const dis0 = computeEmotionKeeperPose('disappointed', 0.25, 0);
  assert.ok(dis0 !== null && (dis0.bodyYOffset ?? 0) < 0);

  const disTantrum = computeEmotionKeeperPose('disappointed', 0.3, 1);
  assert.ok(disTantrum !== null && Math.abs(disTantrum.bodyAngle ?? 0) < 1.8);

  const disSitCry = computeEmotionKeeperPose('disappointed', 0.35, 2);
  assert.ok(disSitCry !== null && (disSitCry.bodyYOffset ?? 0) <= -0.58);
  assert.ok((disSitCry.kakiKiri ?? 0) < -1.0 && (disSitCry.kakiKanan ?? 0) > 1.0);

  const disHang = computeEmotionKeeperPose('disappointed', 0.3, 4);
  assert.ok(disHang !== null && (disHang.bodyYOffset ?? 0) > 0.5);
});

test('agile keeper descends cleanly back onto grass after jumping', () => {
  const puppet = createInitialPhysicsState(GOALKEEPER_RIG_CONFIG);
  let jumpElapsed: number | null = 0;
  let peakY = puppet.bodyY;

  for (let i = 0; i < 200; i++) {
    const dt = 0.016;
    if (jumpElapsed !== null) {
      jumpElapsed += dt;
      if (jumpElapsed >= PC_JUMP_DURATION) jumpElapsed = null;
    }
    stepPuppetPhysics(
      puppet,
      GOALKEEPER_RIG_CONFIG,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        lockUpright: true,
        keeperAgileMode: true,
        pcInput: {
          moveDir: 0,
          crouch: false,
          jumpElapsed,
          raiseArmLeft: false,
          raiseArmRight: false,
          raiseLegLeft: false,
          raiseLegRight: false,
          walkTime: 0,
          screenHalfWidth: GOALKEEPER_RIG_CONFIG.stageHalfWidth,
        },
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
      },
      dt
    );
    peakY = Math.max(peakY, puppet.bodyY);
  }

  const lowestY = computeLowestPuppetY(
    puppet.bodyY,
    puppet.bodyAngle,
    {
      tanganKiri: puppet.limbs.tanganKiri.angle,
      tanganKanan: puppet.limbs.tanganKanan.angle,
      kakiKiri: puppet.limbs.kakiKiri.angle,
      kakiKanan: puppet.limbs.kakiKanan.angle,
    },
    GOALKEEPER_RIG_CONFIG
  );

  assert.ok(peakY > GOALKEEPER_RIG_CONFIG.body.baseWorldY + 0.8, 'Keeper must actually jump upward');
  assert.equal(puppet.isGrounded, true, 'Keeper must return to grass under gravity');
  assert.equal(puppet.velY, 0, 'Vertical velocity must settle to 0 on grass');
  assert.ok(Math.abs(lowestY - GOALKEEPER_RIG_CONFIG.floorY) < 0.02, 'Feet must rest on grass floorY');
  assert.ok(Math.abs(puppet.bodyY - GOALKEEPER_RIG_CONFIG.body.baseWorldY) < 0.12);
});

test('releaseCaughtBall drops ball onto grass under gravity and settles', () => {
  const ball = createInitialBallState();
  const puppet = createInitialPhysicsState(GOALKEEPER_RIG_CONFIG);
  ball.active = true;
  ball.caughtPart = 'tanganKanan';
  ball.catchStyle = 'two_hands_clamp';
  ball.y = 1.6;
  releaseCaughtBall(ball);

  assert.equal(ball.caughtPart, null);
  for (let i = 0; i < 240; i++) {
    stepBallPhysics(ball, puppet, 0.016, {
      allowKeeperCollision: false,
      isPlayerKeeper: true,
    });
  }
  assert.equal(ball.isSettled, true);
  assert.equal(ball.vx, 0);
  assert.equal(ball.vz, 0);
  assert.ok(Math.abs(ball.y - BALL_RADIUS) < 0.01);
});

test('high-speed shot at low fps still hits goalpost without tunneling and settles on grass', () => {
  const ball = createInitialBallState();
  const puppet = createInitialPhysicsState(GOALKEEPER_RIG_CONFIG);
  puppet.bodyX = 5.0;

  launchBall(ball, {
    targetX: GOAL_HALF_WIDTH,
    targetY: GOAL_HEIGHT * 0.6,
    power: 1.0,
    curve: 0,
  });

  let outcome: string | undefined;
  for (let i = 0; i < 180; i++) {
    const ev = stepBallPhysics(ball, puppet, 0.04, {
      allowKeeperCollision: false,
      isPlayerKeeper: false,
    });
    if (ev.outcome && !outcome) {
      outcome = ev.outcome;
    }
  }
  assert.equal(outcome, 'post');
  assert.equal(ball.isSettled, true);
  assert.ok(Math.abs(ball.y - BALL_RADIUS) < 0.01);
});

test('ball hitting inner side of left post deflects into the goal', () => {
  const ball = createInitialBallState();
  const puppet = createInitialPhysicsState(GOALKEEPER_RIG_CONFIG);
  puppet.bodyX = 5.0;

  // Bidik sisi dalam tiang kiri (sekitar 0.16m di dalam sumbu tiang)
  launchBall(ball, {
    targetX: -GOAL_HALF_WIDTH + 0.16,
    targetY: GOAL_HEIGHT * 0.5,
    power: 0.82,
    curve: 0,
  });

  let outcome: string | undefined;
  let sawPostHit = false;
  for (let i = 0; i < 360; i++) {
    const ev = stepBallPhysics(ball, puppet, 0.014, {
      allowKeeperCollision: false,
      isPlayerKeeper: false,
    });
    if (ev.hitPost) sawPostHit = true;
    if (ev.outcome && !outcome) {
      outcome = ev.outcome;
    }
  }
  assert.equal(sawPostHit, true, 'Ball must clip inner side of left post');
  assert.equal(outcome, 'goal', 'Inner post hit must deflect into the goal');
  assert.equal(ball.inGoalNet, true);
  assert.ok(ball.z <= GOAL_Z);
});

test('ball hitting inner underside of crossbar deflects down into the goal', () => {
  const ball = createInitialBallState();
  const puppet = createInitialPhysicsState(GOALKEEPER_RIG_CONFIG);
  puppet.bodyX = 5.0;

  // Bidik bagian bawah dalam mistar atas (sekitar 0.15m di bawah sumbu mistar)
  launchBall(ball, {
    targetX: 0.4,
    targetY: GOAL_HEIGHT - 0.15,
    power: 0.86,
    curve: 0,
  });

  let outcome: string | undefined;
  let sawPostHit = false;
  for (let i = 0; i < 360; i++) {
    const ev = stepBallPhysics(ball, puppet, 0.014, {
      allowKeeperCollision: false,
      isPlayerKeeper: false,
    });
    if (ev.hitPost) sawPostHit = true;
    if (ev.outcome && !outcome) {
      outcome = ev.outcome;
    }
  }
  assert.equal(sawPostHit, true, 'Ball must clip underside of crossbar');
  assert.equal(outcome, 'goal', 'Inner crossbar hit must deflect into the goal');
  assert.equal(ball.inGoalNet, true);
  assert.ok(ball.z <= GOAL_Z);
});

test('ball hitting outer side of post and crossbar bounces outward', () => {
  const puppet = createInitialPhysicsState(GOALKEEPER_RIG_CONFIG);
  puppet.bodyX = 5.0;

  const ballOuterPost = createInitialBallState();
  launchBall(ballOuterPost, {
    targetX: -GOAL_HALF_WIDTH - 0.14,
    targetY: GOAL_HEIGHT * 0.5,
    power: 0.8,
    curve: 0,
  });
  let postOutcome: string | undefined;
  for (let i = 0; i < 240; i++) {
    const ev = stepBallPhysics(ballOuterPost, puppet, 0.014, {
      allowKeeperCollision: false,
      isPlayerKeeper: false,
    });
    if (ev.outcome && !postOutcome) {
      postOutcome = ev.outcome;
      assert.ok(ballOuterPost.vz > 0, 'Outer post hit must bounce outward');
    }
  }
  assert.equal(postOutcome, 'post');
  assert.equal(ballOuterPost.inGoalNet, false);

  const ballOuterTop = createInitialBallState();
  launchBall(ballOuterTop, {
    targetX: 0.0,
    targetY: GOAL_HEIGHT + 0.14,
    power: 0.85,
    curve: 0,
  });
  let topOutcome: string | undefined;
  for (let i = 0; i < 240; i++) {
    const ev = stepBallPhysics(ballOuterTop, puppet, 0.014, {
      allowKeeperCollision: false,
      isPlayerKeeper: false,
    });
    if (ev.outcome && !topOutcome) {
      topOutcome = ev.outcome;
      assert.ok(ballOuterTop.vz > 0, 'Outer crossbar hit must bounce outward');
    }
  }
  assert.equal(topOutcome, 'post');
  assert.equal(ballOuterTop.inGoalNet, false);
});

test('all expanded celebrate and disappointed variants return distinct, finite, bounded silly poses', () => {
  const celebrateSignatures = new Set<string>();
  for (let v = 0; v < CELEBRATE_VARIANT_COUNT; v++) {
    const pose = computeEmotionKeeperPose('celebrate', 0.45, v);
    assert.ok(pose !== null, `Celebrate variant ${v} must return pose`);
    for (const val of [
      pose.bodyAngle ?? 0,
      pose.bodyYOffset ?? 0,
      pose.xOffset ?? 0,
      pose.zOffset ?? 0,
      pose.tanganKiri ?? 0,
      pose.tanganKanan ?? 0,
      pose.kakiKiri ?? 0,
      pose.kakiKanan ?? 0,
    ]) {
      assert.ok(Number.isFinite(val), `Celebrate variant ${v} contains non-finite value`);
    }
    if (!pose.allowUnwrappedAngle) {
      assert.ok(
        Math.abs(pose.bodyAngle ?? 0) <= Math.PI * 0.55,
        `Celebrate variant ${v} bodyAngle must not freeze upside-down`
      );
    }
    celebrateSignatures.add(
      JSON.stringify([
        Number((pose.bodyAngle ?? 0).toFixed(2)),
        Number((pose.bodyYOffset ?? 0).toFixed(2)),
        Number((pose.xOffset ?? 0).toFixed(2)),
        Number((pose.zOffset ?? 0).toFixed(2)),
        Number((pose.hopVelocity ?? 0).toFixed(2)),
        Number((pose.tanganKiri ?? 0).toFixed(2)),
        Number((pose.kakiKiri ?? 0).toFixed(2)),
      ])
    );
  }
  assert.equal(celebrateSignatures.size, CELEBRATE_VARIANT_COUNT);
  assert.ok(CELEBRATE_VARIANT_COUNT >= 15);

  const disappointedSignatures = new Set<string>();
  for (let v = 0; v < DISAPPOINTED_VARIANT_COUNT; v++) {
    const pose = computeEmotionKeeperPose('disappointed', 0.55, v);
    assert.ok(pose !== null, `Disappointed variant ${v} must return pose`);
    for (const val of [
      pose.bodyAngle ?? 0,
      pose.bodyYOffset ?? 0,
      pose.xOffset ?? 0,
      pose.tanganKiri ?? 0,
      pose.tanganKanan ?? 0,
      pose.kakiKiri ?? 0,
      pose.kakiKanan ?? 0,
    ]) {
      assert.ok(Number.isFinite(val), `Disappointed variant ${v} contains non-finite value`);
    }
    assert.ok(
      Math.abs(pose.bodyAngle ?? 0) <= Math.PI * 0.55,
      `Disappointed variant ${v} bodyAngle must not freeze upside-down`
    );
    disappointedSignatures.add(
      JSON.stringify([
        Number((pose.bodyAngle ?? 0).toFixed(2)),
        Number((pose.bodyYOffset ?? 0).toFixed(2)),
        Number((pose.xOffset ?? 0).toFixed(2)),
        Number((pose.hopVelocity ?? 0).toFixed(2)),
        Number((pose.tanganKiri ?? 0).toFixed(2)),
        Number((pose.kakiKiri ?? 0).toFixed(2)),
      ])
    );
  }
  assert.equal(disappointedSignatures.size, DISAPPOINTED_VARIANT_COUNT);
  assert.ok(DISAPPOINTED_VARIANT_COUNT >= 12);
});

