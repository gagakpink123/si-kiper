import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_CALLOUT_BOUNCE,
  DEFAULT_MENU_BOUNCE,
  isBouncyExiting,
  isBouncyMounted,
  resolveNextBouncyStage,
} from './bouncyPresence';

test('resolveNextBouncyStage transitions smoothly through enter and exit lifecycle', () => {
  assert.equal(resolveNextBouncyStage('exited', false), 'exited');
  assert.equal(isBouncyMounted('exited'), false);

  const onOpen = resolveNextBouncyStage('exited', true);
  assert.equal(onOpen, 'entering');
  assert.equal(isBouncyMounted(onOpen), true);
  assert.equal(isBouncyExiting(onOpen), false);

  const onCloseDuringEnter = resolveNextBouncyStage('entering', false);
  assert.equal(onCloseDuringEnter, 'exiting');
  assert.equal(isBouncyMounted(onCloseDuringEnter), true);
  assert.equal(isBouncyExiting(onCloseDuringEnter), true);

  const onCloseAfterEntered = resolveNextBouncyStage('entered', false);
  assert.equal(onCloseAfterEntered, 'exiting');
  assert.equal(isBouncyMounted(onCloseAfterEntered), true);

  const onReopenWhileExiting = resolveNextBouncyStage('exiting', true);
  assert.equal(onReopenWhileExiting, 'entering');
  assert.equal(isBouncyExiting(onReopenWhileExiting), false);

  assert.equal(resolveNextBouncyStage('entered', true), 'entered');
});

test('bouncy animation timing constants remain positive and responsive', () => {
  assert.ok(DEFAULT_MENU_BOUNCE.enterMs >= 250 && DEFAULT_MENU_BOUNCE.enterMs <= 500);
  assert.ok(DEFAULT_MENU_BOUNCE.exitMs >= 160 && DEFAULT_MENU_BOUNCE.exitMs <= 350);
  assert.ok(DEFAULT_CALLOUT_BOUNCE.enterMs >= 250 && DEFAULT_CALLOUT_BOUNCE.enterMs <= 500);
  assert.ok(DEFAULT_CALLOUT_BOUNCE.exitMs >= 160 && DEFAULT_CALLOUT_BOUNCE.exitMs <= 350);
});
