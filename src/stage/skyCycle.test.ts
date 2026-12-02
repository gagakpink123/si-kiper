import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSkyCycle, SKY_CYCLE_DURATION_SEC } from './skyCycle';

test('evaluateSkyCycle smoothly cycles Day -> Evening -> Night -> Morning across full cycle', () => {
  const day = evaluateSkyCycle(0, SKY_CYCLE_DURATION_SEC);
  const evening = evaluateSkyCycle(SKY_CYCLE_DURATION_SEC * 0.25, SKY_CYCLE_DURATION_SEC);
  const night = evaluateSkyCycle(SKY_CYCLE_DURATION_SEC * 0.5, SKY_CYCLE_DURATION_SEC);
  const morning = evaluateSkyCycle(SKY_CYCLE_DURATION_SEC * 0.75, SKY_CYCLE_DURATION_SEC);

  assert.equal(day.phase, 'day');
  assert.equal(evening.phase, 'evening');
  assert.equal(night.phase, 'night');
  assert.equal(morning.phase, 'morning');

  assert.ok(day.sunAlpha > 0.9 && day.starAlpha < 0.1);
  assert.ok(night.moonAlpha > 0.9 && night.starAlpha > 0.9 && night.floodlightAlpha > 0.9);
  assert.match(evening.skyTop, /^#[0-9a-f]{6}$/i);
  assert.match(night.hemiSkyColor, /^#[0-9a-f]{6}$/i);
  assert.match(day.cityBack, /^#[0-9a-f]{6}$/i);
  assert.match(evening.cityFront, /^#[0-9a-f]{6}$/i);
  assert.match(night.paradeSilhouette, /^#[0-9a-f]{6}$/i);
  assert.equal(day.paradeSilhouette.toLowerCase(), '#ffffff');
  assert.equal(night.paradeSilhouette.toLowerCase(), '#000000');
  assert.notEqual(day.cityFront, night.cityFront);
  assert.ok(night.cityWindowAlpha > day.cityWindowAlpha);
});
