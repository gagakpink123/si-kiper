import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBodyJointLocalPos,
  computeHangingLocalAngle,
  computeLimbComWorldAngle,
  computeLimbMeshOffset,
  computeLowestPuppetY,
  DEFAULT_RIG_CONFIG,
  LIMB_IDS,
  PREVIEW_REFERENCE_SIZE,
} from './rigConfig';

test('all 4 limbs align pixel-accurately to preview_wayang_lengkap at zero pose', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const ppu = cfg.pixelsPerUnit;
  const previewW = PREVIEW_REFERENCE_SIZE.widthPx;
  const previewH = PREVIEW_REFERENCE_SIZE.heightPx;

  const expectedOffsetsInPreview: Record<string, { dx: number; dy: number }> = {
    tanganKiri: { dx: 0, dy: 478 },
    tanganKanan: { dx: 557, dy: 478 },
    kakiKiri: { dx: 178, dy: 866 },
    kakiKanan: { dx: 507, dy: 866 },
  };

  for (const id of LIMB_IDS) {
    const limb = cfg.limbs[id];
    const [jx, jy] = computeBodyJointLocalPos(
      limb.attachPx,
      cfg.body.widthPx,
      cfg.body.heightPx,
      limb.zOffset,
      ppu
    );
    const [ox, oy] = computeLimbMeshOffset(limb.pivotPx, limb.widthPx, limb.heightPx, ppu);

    const meshWorldCenterX = cfg.body.baseWorldX + jx + ox;
    const meshWorldCenterY = cfg.body.baseWorldY + jy + oy;

    // Convert mesh top-left back to preview pixels
    const topLeftPreviewX = meshWorldCenterX * ppu + previewW / 2 - limb.widthPx / 2;
    const topLeftPreviewY = previewH - (meshWorldCenterY * ppu + limb.heightPx / 2);

    const expected = expectedOffsetsInPreview[id];
    assert.ok(
      Math.abs(topLeftPreviewX - expected.dx) < 0.5,
      `${id} X mismatch: got ${topLeftPreviewX.toFixed(2)}, expected ${expected.dx}`
    );
    assert.ok(
      Math.abs(topLeftPreviewY - expected.dy) < 0.5,
      `${id} Y mismatch: got ${topLeftPreviewY.toFixed(2)}, expected ${expected.dy}`
    );
  }
});

test('hanging equilibrium points straight down (-PI/2 in world space)', () => {
  for (const id of LIMB_IDS) {
    const limb = DEFAULT_RIG_CONFIG.limbs[id];
    const hangAngle = computeHangingLocalAngle(0.2, limb.comOffsetPx);
    const worldComAngle = computeLimbComWorldAngle(0.2, hangAngle, limb.comOffsetPx);
    const normalized = Math.atan2(Math.sin(worldComAngle), Math.cos(worldComAngle));
    assert.ok(
      Math.abs(normalized - -Math.PI / 2) < 1e-6,
      `${id} hanging world angle should be -PI/2, got ${normalized}`
    );
  }
});

test('lowest puppet Y rests right near floor level at initial pose', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const minY = computeLowestPuppetY(
    cfg.body.baseWorldY,
    0,
    { tanganKiri: 0, tanganKanan: 0, kakiKiri: 0, kakiKanan: 0 },
    cfg
  );
  assert.ok(minY >= -0.02 && minY <= 0.05, `Expected minY near 0, got ${minY}`);
});
