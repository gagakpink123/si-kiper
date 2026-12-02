import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSoundHoregSoundscape,
  type StereoBufferData,
} from './stereoSoundscapes';

function assertValidStereoBuffer(data: StereoBufferData, expectedDurMin: number) {
  assert.ok(data.left instanceof Float32Array);
  assert.ok(data.right instanceof Float32Array);
  assert.equal(data.left.length, data.right.length);
  assert.ok(data.duration >= expectedDurMin);
  assert.equal(data.left.length, Math.floor(data.sampleRate * data.duration));

  let hasNonZero = false;
  let hasStereoDifference = false;
  let maxAbs = 0;

  for (let i = 0; i < data.left.length; i++) {
    const l = data.left[i];
    const r = data.right[i];
    assert.ok(!Number.isNaN(l) && Number.isFinite(l));
    assert.ok(!Number.isNaN(r) && Number.isFinite(r));
    maxAbs = Math.max(maxAbs, Math.abs(l), Math.abs(r));
    if (Math.abs(l) > 0.001 || Math.abs(r) > 0.001) {
      hasNonZero = true;
    }
    if (Math.abs(l - r) > 0.01) {
      hasStereoDifference = true;
    }
  }

  assert.ok(hasNonZero, 'Audio buffer must contain non-silent samples');
  assert.ok(hasStereoDifference, 'Buffer must be true stereo with spatial differences');
  assert.ok(maxAbs > 0.1 && maxAbs < 1.8, 'Audio volume must be in a healthy dynamic range');

  // Verify smooth seamless loop boundary (no harsh pop at index 0 vs index N-1)
  const boundaryDiffL = Math.abs(data.left[0] - data.left[data.left.length - 1]);
  const boundaryDiffR = Math.abs(data.right[0] - data.right[data.right.length - 1]);
  assert.ok(boundaryDiffL < 0.05, 'Left channel seamless loop transition');
  assert.ok(boundaryDiffR < 0.05, 'Right channel seamless loop transition');
}

test('createSoundHoregSoundscape generates 136 BPM sub-bass kicks & festival crowd', () => {
  const buf = createSoundHoregSoundscape(22050);
  assertValidStereoBuffer(buf, 6.0);
});
