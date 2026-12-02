import assert from 'node:assert/strict';
import test from 'node:test';
import { nextCalloutHeadSide, resolveCalloutLayout } from './calloutAnchor';

test('nextCalloutHeadSide alternates right and left consistently', () => {
  const first = nextCalloutHeadSide(null);
  const second = nextCalloutHeadSide(first);
  const third = nextCalloutHeadSide(second);
  const fourth = nextCalloutHeadSide(third);

  assert.equal(first, 'right');
  assert.equal(second, 'left');
  assert.equal(third, 'right');
  assert.equal(fourth, 'left');
});

test('GILIRANMU callout stays horizontally centered and proportionally positioned above goal across viewports', () => {
  const desktopRight = resolveCalloutLayout('GILIRANMU!', 'right', 310, 220, 1280, 720);
  const desktopLeft = resolveCalloutLayout('GILIRANMU!', 'left', 940, 180, 1280, 720);
  const portrait = resolveCalloutLayout('GILIRANMU!', 'right', 195, 455, 390, 844);
  const shortLandscape = resolveCalloutLayout('GILIRANMU!', 'left', 333, 160, 667, 375);

  assert.equal(desktopRight.placement, 'center');
  assert.equal(desktopRight.tailPlacement, 'bottom-center');
  assert.equal(desktopRight.leftPx, 640);
  assert.equal(desktopRight.topPx, 144);

  assert.equal(desktopLeft.placement, 'center');
  assert.equal(desktopLeft.leftPx, 640);
  assert.equal(desktopLeft.topPx, 144);

  assert.equal(portrait.placement, 'center');
  assert.ok(portrait.topPx > 260 && portrait.topPx < 360, 'portrait GILIRANMU should sit proportionally above goal');

  assert.equal(shortLandscape.placement, 'center');
  assert.ok(shortLandscape.topPx >= 60 && shortLandscape.topPx <= 80, 'short landscape GILIRANMU should sit cleanly between scoreboard and crossbar');
});

test('outcome callouts anchor to top-right and top-left of keeper head with inward bottom-side tails', () => {
  const headX = 640;
  const headY = 280;

  const topRight = resolveCalloutLayout('GOL!', 'right', headX, headY, 1280, 720);
  assert.equal(topRight.placement, 'right');
  assert.equal(topRight.tailPlacement, 'bottom-left');
  assert.ok((topRight.leftPx ?? 0) > headX + 20, 'top-right balloon must clear right side of head');
  assert.ok(topRight.topPx < headY, 'top-right balloon must sit above head');

  const topLeft = resolveCalloutLayout('DITEPIS!', 'left', headX, headY, 1280, 720);
  assert.equal(topLeft.placement, 'left');
  assert.equal(topLeft.tailPlacement, 'bottom-right');
  assert.ok(
    1280 - (topLeft.rightPx ?? 0) < headX - 20,
    'top-left balloon right edge must clear left side of head'
  );
  assert.ok(topLeft.topPx < headY, 'top-left balloon must sit above head');
});

test('outcome callouts clamp safely below header and inside narrow mobile and landscape screen bounds', () => {
  const clampedRight = resolveCalloutLayout('MELESET!', 'right', 385, 30, 390, 844);
  assert.ok((clampedRight.leftPx ?? 0) <= 390 - 206);
  assert.ok(clampedRight.topPx >= 146, 'desktop/portrait minTopAnchor prevents overlapping top scoreboard/buttons');

  const clampedShortLandscape = resolveCalloutLayout('TIANG!', 'left', 15, 25, 667, 375);
  assert.ok((clampedShortLandscape.rightPx ?? 0) <= 667 - 168);
  assert.ok(clampedShortLandscape.topPx >= 90, 'short landscape minTopAnchor prevents overlapping top bar');
});
