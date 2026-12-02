import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeConvoyPlacements,
  computeHitTargetScreenX,
  CONVOY_SCENE_GAP_UNITS,
  CONVOY_SCROLL_SPEED_UNITS_PER_SEC,
  getCenterUrbanScene,
  hitTestSoundHoregConvoy,
  TOTAL_CONVOY_WIDTH_UNITS,
  URBAN_SCENES,
} from './urbanParallax';

test('URBAN_SCENES keeps only Sound Horeg parade with zero gap and preserved speed', () => {
  const ids = URBAN_SCENES.map((s) => s.id);
  assert.deepEqual(ids, ['sound_horeg']);
  assert.equal(CONVOY_SCENE_GAP_UNITS, 0);
  assert.equal(URBAN_SCENES[0].gapAfterUnits, 0);
  assert.equal(CONVOY_SCROLL_SPEED_UNITS_PER_SEC, 18);
  assert.equal(TOTAL_CONVOY_WIDTH_UNITS, URBAN_SCENES[0].widthUnits);
});

test('computeConvoyPlacements loops continuously right-to-left with zero gap across viewports', () => {
  for (const [w, unit] of [
    [390, 0.85],
    [1280, 1.0],
    [1920, 1.0],
  ] as const) {
    const p0 = computeConvoyPlacements(w, 0, unit, 0);
    const p1 = computeConvoyPlacements(w, 2, unit, 0);

    assert.ok(p0.length >= 2, `Should cover viewport ${w} seamlessly`);
    // Gerak dari kanan ke kiri (x berkurang seiring waktu bertambah)
    assert.ok(p1[0].x < p0[0].x);
    assert.equal(getCenterUrbanScene(w, 2, unit, 0), 'sound_horeg');

    // Jarak antar 1 sesi rombongan Sound Horeg dan sesi berikutnya tepat 0 (tanpa jeda)
    const sorted = [...p0].sort((a, b) => a.x - b.x);
    assert.ok(sorted[0].x <= 0, 'First placement covers left viewport edge');
    assert.ok(
      sorted[sorted.length - 1].x + sorted[sorted.length - 1].width >= w,
      'Last placement covers right viewport edge'
    );
    for (let i = 0; i < sorted.length - 1; i++) {
      const gap = sorted[i + 1].x - (sorted[i].x + sorted[i].width);
      assert.ok(Math.abs(gap) < 0.001, `Expected zero gap, got ${gap}`);
    }
  }
});

test('hitTestSoundHoregConvoy identifies truck, dancers, and crowd and tracks position over 4 seconds', () => {
  const w = 1280;
  const unit = 1.0;
  const t0 = 5.0;
  const placements = computeConvoyPlacements(w, t0, unit, 0);
  const visible = placements.find((p) => p.x >= -100 && p.x + p.width >= 600) ?? placements[0];

  const truckHit = hitTestSoundHoregConvoy(visible.x + 60, w, t0, unit, 0);
  assert.equal(truckHit.kind, 'truck');

  const dancerHit = hitTestSoundHoregConvoy(visible.x + 250, w, t0, unit, 0);
  assert.equal(dancerHit.kind, 'dancer');

  const crowdHit = hitTestSoundHoregConvoy(visible.x + 540, w, t0, unit, 0);
  assert.equal(crowdHit.kind, 'crowd');

  // Verify screen X tracks exact convoy movement 2 seconds later
  const xAtT2 = computeHitTargetScreenX(dancerHit.invariantWorldUnits, t0 + 2, unit, 0);
  const expectedDelta = -2 * CONVOY_SCROLL_SPEED_UNITS_PER_SEC * unit;
  assert.ok(Math.abs(xAtT2 - dancerHit.hitScreenX - expectedDelta) < 0.01);
});
