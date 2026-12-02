import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normBallVec,
  rotateBallVec,
  SOCCER_BALL_GEOMETRY,
} from './soccerBall2d';

test('SOCCER_BALL_GEOMETRY builds standard truncated icosahedron topology (12 pentagons, 30 seams)', () => {
  assert.equal(SOCCER_BALL_GEOMETRY.faces.length, 12);
  assert.equal(SOCCER_BALL_GEOMETRY.seams.length, 30);

  for (const face of SOCCER_BALL_GEOMETRY.faces) {
    assert.equal(face.verts.length, 5);
    const centerLen = Math.hypot(face.center.x, face.center.y, face.center.z);
    assert.ok(Math.abs(centerLen - 1) < 1e-6);
    for (const v of face.verts) {
      const len = Math.hypot(v.x, v.y, v.z);
      assert.ok(Math.abs(len - 1) < 1e-6);
    }
  }
});

test('rotateBallVec preserves unit vector length across arbitrary yaw/pitch/roll', () => {
  const unit = normBallVec(1, 2, -3);
  const rotated = rotateBallVec(unit, 1.25, -0.7, 2.1);
  const len = Math.hypot(rotated.x, rotated.y, rotated.z);
  assert.ok(Math.abs(len - 1) < 1e-6);
});
