import test from 'node:test';
import assert from 'node:assert/strict';
import { preloadGameAssets, type PreloadProgressInfo } from './assetPreloader';

test('preloadGameAssets runs and notifies progress through to completion', async () => {
  const progressReports: PreloadProgressInfo[] = [];

  await preloadGameAssets((info) => {
    progressReports.push({ ...info });
  });

  assert.ok(progressReports.length > 0, 'Must have received progress updates');
  const first = progressReports[0];
  const last = progressReports[progressReports.length - 1];

  assert.ok(first.progress >= 0 && first.progress <= 0.2);
  assert.equal(last.progress, 1.0);
  assert.equal(last.statusText, 'Siap bertanding!');

  // Verify progress is monotonically non-decreasing
  for (let i = 1; i < progressReports.length; i++) {
    assert.ok(
      progressReports[i].progress >= progressReports[i - 1].progress,
      'Progress must be non-decreasing'
    );
  }
});
