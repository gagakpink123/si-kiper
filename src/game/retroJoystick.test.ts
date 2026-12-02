import test from 'node:test';
import assert from 'node:assert/strict';
import { computeRetroJoystickState, diffJoystickDirections } from './retroJoystick';

test('computeRetroJoystickState respects deadzone at center and returns empty directions', () => {
  const center = computeRetroJoystickState(0, 0, 36);
  assert.equal(center.knobX, 0);
  assert.equal(center.knobY, 0);
  assert.deepEqual(center.directions, []);

  const microNudge = computeRetroJoystickState(4, -3, 36);
  assert.deepEqual(microNudge.directions, []);
});

test('computeRetroJoystickState clamps knob radius and maps cardinal + diagonal directions', () => {
  const farLeft = computeRetroJoystickState(-120, 0, 36);
  assert.ok(Math.abs(farLeft.knobX - -36) < 1e-6);
  assert.ok(Math.abs(farLeft.knobY) < 1e-6);
  assert.deepEqual(farLeft.directions, ['ArrowLeft']);

  const upRight = computeRetroJoystickState(26, -26, 36);
  assert.ok(Math.hypot(upRight.knobX, upRight.knobY) <= 36.0001);
  assert.deepEqual(upRight.directions, ['ArrowRight', 'ArrowUp']);

  const down = computeRetroJoystickState(0, 32, 36);
  assert.deepEqual(down.directions, ['ArrowDown']);
});

test('diffJoystickDirections emits only pressed/released direction transitions', () => {
  const step1 = diffJoystickDirections([], ['ArrowLeft', 'ArrowUp']);
  assert.deepEqual(step1, [
    { code: 'ArrowLeft', pressed: true },
    { code: 'ArrowUp', pressed: true },
  ]);

  const step2 = diffJoystickDirections(['ArrowLeft', 'ArrowUp'], ['ArrowRight', 'ArrowUp']);
  assert.deepEqual(step2, [
    { code: 'ArrowLeft', pressed: false },
    { code: 'ArrowRight', pressed: true },
  ]);

  const releaseAll = diffJoystickDirections(['ArrowRight', 'ArrowUp'], []);
  assert.deepEqual(releaseAll, [
    { code: 'ArrowRight', pressed: false },
    { code: 'ArrowUp', pressed: false },
  ]);
});
