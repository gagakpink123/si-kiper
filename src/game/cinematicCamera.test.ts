import test from 'node:test';
import assert from 'node:assert/strict';
import { GOAL_Z } from './ballPhysics';
import {
  computeKeeperOrbitFullShot,
  CUTAWAY_ENTER_MS,
  CUTAWAY_EXIT_MS,
  CUTAWAY_HOLD_MS,
  CUTAWAY_TOTAL_MS,
  evaluateCutawayTimeline,
  shouldTriggerParadeHitCutaway,
} from './cinematicCamera';

test('computeKeeperOrbitFullShot frames keeper in full shot and sweeps orbit smoothly', () => {
  const start = computeKeeperOrbitFullShot({
    mode: 'win',
    keeperWorldX: 1.4,
    keeperWorldZ: -6.65,
    elapsedSec: 0,
    isPortrait: false,
    isNarrowPortrait: false,
    orbitDirection: 1,
  });
  const mid = computeKeeperOrbitFullShot({
    mode: 'win',
    keeperWorldX: 1.4,
    keeperWorldZ: -6.65,
    elapsedSec: 1.3,
    isPortrait: false,
    isNarrowPortrait: false,
    orbitDirection: 1,
  });
  const end = computeKeeperOrbitFullShot({
    mode: 'win',
    keeperWorldX: 1.4,
    keeperWorldZ: -6.65,
    elapsedSec: 2.6,
    isPortrait: false,
    isNarrowPortrait: false,
    orbitDirection: 1,
  });

  // Orbit sweeps from left azimuth to right azimuth around keeperWorldX
  assert.ok(start.azimuthRad < 0);
  assert.ok(Math.abs(mid.azimuthRad) < 0.05);
  assert.ok(end.azimuthRad > 0);
  assert.ok(end.radius < start.radius, 'Zooms in gently along orbit');
  assert.equal(start.lookX, 1.4);
  assert.equal(start.lookZ, -6.65);

  // Full shot height fits entire keeper (~2.57m) comfortably inside camera vertical frustum
  const visibleHeight = 2 * end.radius * Math.tan((end.fov * Math.PI) / 360);
  assert.ok(visibleHeight >= 3.2 && visibleHeight <= 4.2, `Expected full-shot height, got ${visibleHeight}`);

  // Loss frames lower center for sitting-on-floor keeper
  const lossShot = computeKeeperOrbitFullShot({
    mode: 'loss',
    keeperWorldX: -0.8,
    keeperWorldZ: -6.65,
    elapsedSec: 1.2,
    isPortrait: true,
    isNarrowPortrait: false,
  });
  assert.ok(lossShot.lookY < start.lookY);
  assert.ok(lossShot.radius > end.radius, 'Portrait uses wider radius to keep splayed limbs in frame');
});

test('shouldTriggerParadeHitCutaway detects airborne out-of-goal shots reaching background parade', () => {
  assert.equal(
    shouldTriggerParadeHitCutaway({
      active: true,
      inGoalNet: false,
      caughtPart: null,
      x: 4.2,
      y: 2.1,
      z: GOAL_Z - 3.0,
      vz: -14.0,
    }),
    true
  );

  // Goal net ball never triggers parade cutaway
  assert.equal(
    shouldTriggerParadeHitCutaway({
      active: true,
      inGoalNet: true,
      caughtPart: null,
      x: 0.5,
      y: 1.2,
      z: GOAL_Z - 3.0,
      vz: -8.0,
    }),
    false
  );

  // Ball not yet past ad-boards does not trigger prematurely
  assert.equal(
    shouldTriggerParadeHitCutaway({
      active: true,
      inGoalNet: false,
      caughtPart: null,
      x: 4.2,
      y: 2.1,
      z: GOAL_Z - 1.0,
      vz: -14.0,
    }),
    false
  );

  // Low ground dribble does not fly into parade
  assert.equal(
    shouldTriggerParadeHitCutaway({
      active: true,
      inGoalNet: false,
      caughtPart: null,
      x: 4.2,
      y: 0.24,
      z: GOAL_Z - 3.0,
      vz: -2.0,
    }),
    false
  );
});

test('evaluateCutawayTimeline progresses enter -> 4s hold -> exit -> done', () => {
  const cfg = {
    startedAtMs: 1000,
    enterMs: CUTAWAY_ENTER_MS,
    holdMs: CUTAWAY_HOLD_MS,
    exitMs: CUTAWAY_EXIT_MS,
  };
  assert.equal(CUTAWAY_HOLD_MS, 4000);

  const entering = evaluateCutawayTimeline(1000 + 190, cfg);
  assert.equal(entering.phase, 'enter');
  assert.ok(entering.zoomBlend > 0 && entering.zoomBlend < 1);
  assert.ok(entering.canvas3dOpacity < 1);

  const holding = evaluateCutawayTimeline(1000 + CUTAWAY_ENTER_MS + 2000, cfg);
  assert.equal(holding.phase, 'hold');
  assert.equal(holding.zoomBlend, 1);
  assert.equal(holding.letterboxAlpha, 1);
  assert.equal(holding.canvas3dOpacity, 0);
  assert.equal(holding.holdElapsedSec, 2);

  const exiting = evaluateCutawayTimeline(1000 + CUTAWAY_ENTER_MS + CUTAWAY_HOLD_MS + 190, cfg);
  assert.equal(exiting.phase, 'exit');
  assert.ok(exiting.zoomBlend > 0 && exiting.zoomBlend < 1);
  assert.ok(exiting.canvas3dOpacity > 0);

  const done = evaluateCutawayTimeline(1000 + CUTAWAY_TOTAL_MS + 10, cfg);
  assert.equal(done.phase, 'done');
  assert.equal(done.done, true);
  assert.equal(done.canvas3dOpacity, 1);
  assert.equal(done.zoomBlend, 0);
});
