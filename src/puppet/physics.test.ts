import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOTTOM_CENTER_OFFSET_Y,
  computeDraggedLimbAngle,
  createInitialPhysicsState,
  evaluatePresetPose,
  haltPuppetMotion,
  resetPhysicsState,
  stepPuppetPhysics,
  TOP_CENTER_OFFSET_Y,
} from './physics';
import {
  computeHangingLocalAngle,
  computeLowestPuppetY,
  DEFAULT_RIG_CONFIG,
} from './rigConfig';

test('gravity causes raised arm to swing downward like a damped pendulum and settle', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const state = createInitialPhysicsState(cfg);

  assert.equal(state.limbs.tanganKanan.angle, 0);

  for (let i = 0; i < 240; i++) {
    stepPuppetPhysics(
      state,
      cfg,
      { gravityEnabled: true, preset: 'none', presetTime: 0, dragTarget: null },
      1 / 60
    );
  }

  const expectedHang = Math.max(
    cfg.limbs.tanganKanan.minAngle,
    computeHangingLocalAngle(state.bodyAngle, cfg.limbs.tanganKanan.comOffsetPx)
  );
  assert.ok(
    Math.abs(state.limbs.tanganKanan.angle - expectedHang) < 0.08,
    `Expected arm to settle near ${expectedHang.toFixed(3)}, got ${state.limbs.tanganKanan.angle.toFixed(3)}`
  );
  assert.ok(Math.abs(state.limbs.tanganKanan.angularVel) < 0.15);
});

test('lifting body and releasing drops puppet under gravity and resolves floor collision with limb inertia', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const state = createInitialPhysicsState(cfg);

  state.bodyY = cfg.body.baseWorldY + 2.5;
  state.limbs.tanganKiri.angle = computeHangingLocalAngle(0, cfg.limbs.tanganKiri.comOffsetPx);
  state.limbs.tanganKanan.angle = computeHangingLocalAngle(0, cfg.limbs.tanganKanan.comOffsetPx);

  let bounced = false;
  let sawLimbInertia = false;
  let sawImpactEvent = false;

  for (let i = 0; i < 180; i++) {
    const ev = stepPuppetPhysics(
      state,
      cfg,
      { gravityEnabled: true, preset: 'none', presetTime: 0, dragTarget: null },
      1 / 60
    );
    if (ev.landedImpact > 0.5) sawImpactEvent = true;
    if (state.isGrounded && state.velY > 0.1) bounced = true;
    if (Math.abs(state.limbs.tanganKiri.angularVel) > 0.25) sawLimbInertia = true;
  }

  const minY = computeLowestPuppetY(
    state.bodyY,
    state.bodyAngle,
    {
      tanganKiri: state.limbs.tanganKiri.angle,
      tanganKanan: state.limbs.tanganKanan.angle,
      kakiKiri: state.limbs.kakiKiri.angle,
      kakiKanan: state.limbs.kakiKanan.angle,
    },
    cfg
  );

  assert.ok(bounced, 'Puppet should bounce lightly on floor impact');
  assert.ok(sawImpactEvent, 'Landing should emit impact speed for sound');
  assert.ok(sawLimbInertia, 'Limbs should swing due to inertia upon landing');
  assert.ok(minY >= -0.01, `Puppet must not sink below floor y=0, got ${minY}`);
});

test('puppet always returns horizontally to screen center after being displaced', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const state = createInitialPhysicsState(cfg);

  // Uji dalam mode gravitasi aktif
  state.bodyX = 2.4;
  for (let i = 0; i < 180; i++) {
    stepPuppetPhysics(
      state,
      cfg,
      { gravityEnabled: true, preset: 'none', presetTime: 0, dragTarget: null },
      1 / 60
    );
  }
  assert.ok(
    Math.abs(state.bodyX - cfg.body.baseWorldX) < 0.03,
    `Expected bodyX to return to center in gravity mode, got ${state.bodyX}`
  );

  // Uji dalam mode pose kaku
  state.bodyX = -2.2;
  for (let i = 0; i < 120; i++) {
    stepPuppetPhysics(
      state,
      cfg,
      { gravityEnabled: false, preset: 'none', presetTime: 0, dragTarget: null },
      1 / 60
    );
  }
  assert.ok(
    Math.abs(state.bodyX - cfg.body.baseWorldX) < 0.03,
    `Expected bodyX to return to center in rigid mode, got ${state.bodyX}`
  );
});

test('disabling gravity holds posed vertical body and limbs rigid in space', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const state = createInitialPhysicsState(cfg);
  state.bodyY = cfg.body.baseWorldY + 1.4;
  state.limbs.tanganKiri.angle = -0.65;
  state.limbs.kakiKanan.angle = 0.4;

  for (let i = 0; i < 60; i++) {
    stepPuppetPhysics(
      state,
      cfg,
      { gravityEnabled: false, preset: 'none', presetTime: 0, dragTarget: null },
      1 / 60
    );
  }

  assert.equal(state.bodyY, cfg.body.baseWorldY + 1.4);
  assert.equal(state.limbs.tanganKiri.angle, -0.65);
  assert.equal(state.limbs.kakiKanan.angle, 0.4);
});

test('all presets produce distinct bounded choreography and resetPhysicsState restores base pose', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const state = createInitialPhysicsState(cfg);

  const jogetA = evaluatePresetPose('joget', 0.2);
  const jogetB = evaluatePresetPose('joget', 0.65);
  assert.notEqual(jogetA.limbs.tanganKiri, jogetB.limbs.tanganKiri);

  const melambaiKanan = evaluatePresetPose('melambaiKanan', 0.25);
  const melambaiKiri = evaluatePresetPose('melambaiKiri', 0.25);
  assert.ok(melambaiKanan.limbs.tanganKanan > 0.15, 'Right wave lifts right arm');
  assert.ok(melambaiKiri.limbs.tanganKiri < -0.15, 'Left wave lifts left arm');

  const kupuUp = evaluatePresetPose('kupuKupu', Math.PI / (2 * 6.4));
  const kupuDown = evaluatePresetPose('kupuKupu', (3 * Math.PI) / (2 * 6.4));
  assert.ok(kupuUp.limbs.tanganKiri < -0.5 && kupuUp.limbs.tanganKanan > 0.5, 'Butterfly wings lift symmetrically');
  assert.ok(kupuDown.limbs.tanganKiri > 0.7 && kupuDown.limbs.tanganKanan < -0.7, 'Butterfly wings flap down');

  const lompatPeak = evaluatePresetPose('lompat', 0.34);
  assert.ok(lompatPeak.bodyYOffset > 0.8);

  const terbang = evaluatePresetPose('terbang', 0.5);
  assert.ok(terbang.bodyYOffset > 0.5);

  const silat = evaluatePresetPose('silat', 0.3);
  const senam = evaluatePresetPose('senam', 0.3);
  const kocak = evaluatePresetPose('goyangKocak', 0.3);
  assert.notEqual(silat.limbs.tanganKiri, senam.limbs.tanganKiri);
  assert.notEqual(kocak.bodyAngle, 0);

  // Tendang Kiri & Kanan
  const tendangL = evaluatePresetPose('tendangKiri', 0.25);
  const tendangR = evaluatePresetPose('tendangKanan', 0.25);
  assert.ok(tendangL.limbs.kakiKiri < -0.9, 'Left kick should swing left leg out-left');
  assert.ok(tendangR.limbs.kakiKanan > 0.9, 'Right kick should swing right leg out-right');

  // Pukul Kiri & Kanan
  const pukulL = evaluatePresetPose('pukulKiri', 0.18);
  const pukulR = evaluatePresetPose('pukulKanan', 0.18);
  assert.notEqual(pukulL.limbs.tanganKiri, pukulR.limbs.tanganKanan);

  // Salto Kiri & Kanan melakukan putaran penuh 2*PI dan melompat tinggi
  const saltoLMid = evaluatePresetPose('saltoKiri', 0.6);
  const saltoRMid = evaluatePresetPose('saltoKanan', 0.6);
  assert.ok(saltoLMid.bodyYOffset > 0.8);
  assert.ok(saltoLMid.bodyAngle > 1.5);
  assert.ok(saltoRMid.bodyAngle < -1.5);

  // Jalan & Lari
  const jalanA = evaluatePresetPose('jalan', 0.2);
  const lariA = evaluatePresetPose('lari', 0.2);
  assert.notEqual(jalanA.limbs.kakiKiri, lariA.limbs.kakiKiri);

  // Angguk, Joget Itik, Robot Lucu, Pesta Gila
  const anggukA = evaluatePresetPose('angguk', 0.25);
  const itikA = evaluatePresetPose('jogetItik', 0.3);
  const robotA = evaluatePresetPose('robotLucu', 0.05);
  const robotB = evaluatePresetPose('robotLucu', 0.4);
  const pestaA = evaluatePresetPose('pestaGila', 0.22);
  assert.notEqual(anggukA.bodyAngle, 0);
  assert.notEqual(itikA.limbs.tanganKiri, 0);
  assert.notEqual(robotA.limbs.tanganKiri, robotB.limbs.tanganKiri);
  assert.ok(pestaA.bodyYOffset > 0);

  // 3 Tarian Viral TikTok
  const pargoyA = evaluatePresetPose('tiktokPargoy', 0.15);
  const pargoyB = evaluatePresetPose('tiktokPargoy', 0.45);
  const slickA = evaluatePresetPose('tiktokSlickback', 0.2);
  const slickB = evaluatePresetPose('tiktokSlickback', 0.7);
  const jedag0 = evaluatePresetPose('tiktokJedagJedug', 0.05);
  const jedag1 = evaluatePresetPose('tiktokJedagJedug', 0.5);
  assert.notEqual(pargoyA.bodyAngle, pargoyB.bodyAngle);
  assert.notEqual(slickA.bodyXOffset, slickB.bodyXOffset);
  assert.notEqual(jedag0.limbs.tanganKiri, jedag1.limbs.tanganKiri);

  // 3 Gerakan Dasar Baru (Tepuk Tangan, Geleng Kepala, Pemanasan)
  const tepukClap = evaluatePresetPose('tepukTangan', 0.16);
  const tepukOpen = evaluatePresetPose('tepukTangan', 0.36);
  assert.notEqual(tepukClap.limbs.tanganKiri, tepukOpen.limbs.tanganKiri, 'Hands clap and separate');
  const gelengA = evaluatePresetPose('gelengKepala', 0.15);
  const gelengB = evaluatePresetPose('gelengKepala', 0.45);
  assert.notEqual(gelengA.bodyAngle, gelengB.bodyAngle, 'Head/body tilts sideways');
  const pemanasanA = evaluatePresetPose('pemanasan', 0.2);
  assert.ok(pemanasanA.bodyYOffset !== 0 || pemanasanA.limbs.tanganKiri !== 0, 'Warmup engages limbs');

  // 5 Gerakan Dangdut Remix Lucu & Viral
  const koplingA = evaluatePresetPose('dangdutKopling', 0.18);
  const kocokA = evaluatePresetPose('dangdutKocok', 0.22);
  const gergajiA = evaluatePresetPose('dangdutGergaji', 0.25);
  const cendolA = evaluatePresetPose('dangdutCendol', 0.3);
  const patahA = evaluatePresetPose('dangdutPatahPatah', 0.2);
  assert.notEqual(koplingA.limbs.kakiKiri, 0, 'Dangdut Kopling lifts kicking leg');
  assert.notEqual(kocokA.bodyAngle, 0, 'Goyang Ngebor twists body');
  assert.notEqual(gergajiA.limbs.tanganKanan, 0, 'Goyang Gergaji saws with right arm');
  assert.ok(cendolA.bodyYOffset > 0, 'Cendol Dawet bounces up with energy');
  assert.notEqual(patahA.limbs.tanganKiri, patahA.limbs.tanganKanan, 'Breakbeat koplo has staccato pose');

  // 3 Gerakan EDM Dance (Salto Rave, Shuffle, Indian Bhangra)
  const edmSaltoBounce = evaluatePresetPose('edmSalto', 0.25);
  const edmSaltoFlipMid = evaluatePresetPose('edmSalto', 1.5);
  assert.notEqual(edmSaltoBounce.limbs.tanganKiri, 0, 'EDM Salto pumps arms during build-up');
  assert.ok(edmSaltoFlipMid.bodyYOffset > 0.85, 'EDM Salto leaps high during drop flip');
  assert.ok(edmSaltoFlipMid.bodyAngle > 1.5, 'EDM Salto performs full aerial rotation');

  const edmShuffleA = evaluatePresetPose('edmShuffle', 0.15);
  const edmShuffleB = evaluatePresetPose('edmShuffle', 0.7);
  assert.notEqual(edmShuffleA.bodyXOffset, edmShuffleB.bodyXOffset, 'EDM Shuffle glides side to side');
  assert.notEqual(edmShuffleA.limbs.kakiKiri, edmShuffleB.limbs.kakiKiri, 'EDM Shuffle criss-crosses legs');

  const edmIndiaA = evaluatePresetPose('edmIndia', 0.18);
  const edmIndiaB = evaluatePresetPose('edmIndia', 0.55);
  assert.notEqual(edmIndiaA.bodyAngle, edmIndiaB.bodyAngle, 'EDM India sways torso rhythmically');
  assert.notEqual(edmIndiaA.limbs.kakiKiri, edmIndiaB.limbs.kakiKiri, 'EDM India kicks alternating Bhangra knees');

  // Jalan Terbalik: badan terbalik (bodyAngle ≈ PI) dan terjamin tidak tembus lantai
  const terbalikState = createInitialPhysicsState(cfg);
  for (let i = 0; i < 60; i++) {
    stepPuppetPhysics(
      terbalikState,
      cfg,
      { gravityEnabled: true, autoCenterEnabled: true, preset: 'jalanTerbalik', presetTime: i * (1 / 60), dragTarget: null },
      1 / 60
    );
  }
  assert.ok(Math.abs(terbalikState.bodyAngle - Math.PI) < 0.25, 'Body should be inverted around PI');
  const terbalikLowest = computeLowestPuppetY(
    terbalikState.bodyY,
    terbalikState.bodyAngle,
    {
      tanganKiri: terbalikState.limbs.tanganKiri.angle,
      tanganKanan: terbalikState.limbs.tanganKanan.angle,
      kakiKiri: terbalikState.limbs.kakiKiri.angle,
      kakiKanan: terbalikState.limbs.kakiKanan.angle,
    },
    cfg
  );
  assert.ok(terbalikLowest >= -0.02, `Upside-down puppet must stay above floor, got ${terbalikLowest}`);

  state.bodyX = 1.1;
  state.bodyY = 4.0;
  state.limbs.tanganKanan.angle = 0.9;
  resetPhysicsState(state, cfg);

  assert.equal(state.bodyX, cfg.body.baseWorldX);
  assert.equal(state.bodyY, cfg.body.baseWorldY);
  assert.equal(state.limbs.tanganKanan.angle, 0);
});

test('targetBodyX moves puppet smoothly to left, right, and back to center', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const state = createInitialPhysicsState(cfg);

  for (let i = 0; i < 150; i++) {
    stepPuppetPhysics(
      state,
      cfg,
      { gravityEnabled: true, autoCenterEnabled: false, targetBodyX: 2.2, preset: 'none', presetTime: 0, dragTarget: null },
      1 / 60
    );
  }
  assert.ok(Math.abs(state.bodyX - 2.2) < 0.08, `Expected puppet at right target 2.2, got ${state.bodyX}`);

  // Smoothly return to center without overshoot
  for (let i = 0; i < 150; i++) {
    stepPuppetPhysics(
      state,
      cfg,
      { gravityEnabled: true, autoCenterEnabled: false, targetBodyX: cfg.body.baseWorldX, preset: 'none', presetTime: 0, dragTarget: null },
      1 / 60
    );
    assert.ok(state.bodyX >= cfg.body.baseWorldX - 0.05, 'Critically damped center return should not overshoot left');
  }
  assert.ok(Math.abs(state.bodyX - cfg.body.baseWorldX) < 0.05);
});

test('autoCenterEnabled false leaves displaced puppet in place while true returns it to center', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const freeState = createInitialPhysicsState(cfg);
  freeState.bodyX = 1.8;

  for (let i = 0; i < 90; i++) {
    stepPuppetPhysics(
      freeState,
      cfg,
      { gravityEnabled: true, autoCenterEnabled: false, preset: 'none', presetTime: 0, dragTarget: null },
      1 / 60
    );
  }
  assert.ok(freeState.bodyX > 1.5, `Expected displaced bodyX to stay off-center, got ${freeState.bodyX}`);

  for (let i = 0; i < 150; i++) {
    stepPuppetPhysics(
      freeState,
      cfg,
      { gravityEnabled: true, autoCenterEnabled: true, preset: 'none', presetTime: 0, dragTarget: null },
      1 / 60
    );
  }
  assert.ok(Math.abs(freeState.bodyX - cfg.body.baseWorldX) < 0.05);
});

test('PC controls Q/W/A/S raise viewer-perspective limbs smoothly and return to idle when released', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const state = createInitialPhysicsState(cfg);

  for (let i = 0; i < 45; i++) {
    stepPuppetPhysics(
      state,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
        pcInput: {
          moveDir: 0,
          crouch: false,
          jumpElapsed: null,
          raiseArmLeft: true,
          raiseArmRight: true,
          raiseLegLeft: true,
          raiseLegRight: true,
          walkTime: 0,
        },
      },
      1 / 60
    );
  }

  assert.ok(state.limbs.tanganKiri.angle < -0.7, 'Q raises left arm (left side of screen)');
  assert.ok(state.limbs.tanganKanan.angle > 0.7, 'W raises right arm (right side of screen)');
  assert.ok(state.limbs.kakiKiri.angle < -0.9, 'A raises left leg (left side of screen)');
  assert.ok(state.limbs.kakiKanan.angle > 0.9, 'S raises right leg (right side of screen)');

  // Release keys -> limbs settle back smoothly under gravity
  for (let i = 0; i < 200; i++) {
    stepPuppetPhysics(
      state,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
      },
      1 / 60
    );
  }

  const expectedLegHangL = computeHangingLocalAngle(0, cfg.limbs.kakiKiri.comOffsetPx);
  const expectedLegHangR = computeHangingLocalAngle(0, cfg.limbs.kakiKanan.comOffsetPx);
  assert.ok(Math.abs(state.limbs.kakiKiri.angle - expectedLegHangL) < 0.12);
  assert.ok(Math.abs(state.limbs.kakiKanan.angle - expectedLegHangR) < 0.12);
});

test('PC walk, crouch, and jump move smoothly within screen boundaries', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const state = createInitialPhysicsState(cfg);

  // Walk right for 2 seconds with screenHalfWidth = 1.6
  for (let i = 0; i < 120; i++) {
    stepPuppetPhysics(
      state,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
        pcInput: {
          moveDir: 1,
          crouch: false,
          jumpElapsed: null,
          raiseArmLeft: false,
          raiseArmRight: false,
          raiseLegLeft: false,
          raiseLegRight: false,
          walkTime: i / 60,
          screenHalfWidth: 1.6,
        },
      },
      1 / 60
    );
  }
  assert.ok(state.bodyX > 1.3 && state.bodyX <= 1.6 + 1e-6, `Walk right clamped to <= 1.6, got ${state.bodyX}`);

  // Crouch lowers body smoothly
  const preCrouchY = state.bodyY;
  for (let i = 0; i < 35; i++) {
    stepPuppetPhysics(
      state,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
        pcInput: {
          moveDir: 0,
          crouch: true,
          jumpElapsed: null,
          raiseArmLeft: false,
          raiseArmRight: false,
          raiseLegLeft: false,
          raiseLegRight: false,
          walkTime: 0,
          screenHalfWidth: 1.6,
        },
      },
      1 / 60
    );
  }
  assert.ok(state.bodyY < preCrouchY - 0.15, 'Crouch lowers bodyY');

  // Jump lifts body smoothly at mid arc and returns cleanly
  for (let i = 0; i < 18; i++) {
    stepPuppetPhysics(
      state,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
        pcInput: {
          moveDir: 0,
          crouch: false,
          jumpElapsed: (i + 1) * (1 / 60),
          raiseArmLeft: false,
          raiseArmRight: false,
          raiseLegLeft: false,
          raiseLegRight: false,
          walkTime: 0,
          screenHalfWidth: 1.6,
          screenMaxJumpY: cfg.body.baseWorldY + 1.5,
        },
      },
      1 / 60
    );
  }
  assert.ok(state.bodyY > cfg.body.baseWorldY + 0.6, 'Jump rises smoothly upward');
});

test('PC controls E and D lift both arms and both legs simultaneously', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const state = createInitialPhysicsState(cfg);

  for (let i = 0; i < 45; i++) {
    stepPuppetPhysics(
      state,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
        pcInput: {
          moveDir: 0,
          crouch: false,
          jumpElapsed: null,
          raiseArmLeft: false,
          raiseArmRight: false,
          raiseBothArms: true,
          raiseLegLeft: false,
          raiseLegRight: false,
          raiseBothLegs: true,
          walkTime: 0,
        },
      },
      1 / 60
    );
  }

  assert.ok(state.limbs.tanganKiri.angle < -0.7, 'E raises left arm');
  assert.ok(state.limbs.tanganKanan.angle > 0.7, 'E raises right arm');
  assert.ok(state.limbs.kakiKiri.angle < -0.9, 'D raises left leg');
  assert.ok(state.limbs.kakiKanan.angle > 0.9, 'D raises right leg');
});

test('PC controls U/O lean body left/right and Z/X lay puppet on floor with arm beside head', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const leanLeft = createInitialPhysicsState(cfg);
  const leanRight = createInitialPhysicsState(cfg);

  for (let i = 0; i < 60; i++) {
    stepPuppetPhysics(
      leanLeft,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
        pcInput: {
          moveDir: 0,
          crouch: false,
          jumpElapsed: null,
          raiseArmLeft: false,
          raiseArmRight: false,
          raiseLegLeft: false,
          raiseLegRight: false,
          leanDir: -1,
          walkTime: 0,
        },
      },
      1 / 60
    );
    stepPuppetPhysics(
      leanRight,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
        pcInput: {
          moveDir: 0,
          crouch: false,
          jumpElapsed: null,
          raiseArmLeft: false,
          raiseArmRight: false,
          raiseLegLeft: false,
          raiseLegRight: false,
          leanDir: 1,
          walkTime: 0,
        },
      },
      1 / 60
    );
  }

  assert.ok(leanLeft.bodyAngle > 0.3, 'U tilts body toward viewer left (+Z)');
  assert.ok(leanRight.bodyAngle < -0.3, 'O tilts body toward viewer right (-Z)');

  // Z: lie head on left (+PI/2) with left arm beside head
  const lieZ = createInitialPhysicsState(cfg);
  for (let i = 0; i < 90; i++) {
    stepPuppetPhysics(
      lieZ,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
        pcInput: {
          moveDir: 0,
          crouch: false,
          jumpElapsed: null,
          raiseArmLeft: false,
          raiseArmRight: false,
          raiseLegLeft: false,
          raiseLegRight: false,
          lieSide: -1,
          walkTime: 0,
        },
      },
      1 / 60
    );
  }
  assert.ok(Math.abs(lieZ.bodyAngle - Math.PI / 2) < 0.12, 'Z lays puppet with head on left');
  assert.ok(lieZ.limbs.tanganKiri.angle < -1.1, 'Z places left arm beside head');

  // X: lie head on right (-PI/2) with right arm beside head
  const lieX = createInitialPhysicsState(cfg);
  for (let i = 0; i < 90; i++) {
    stepPuppetPhysics(
      lieX,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
        pcInput: {
          moveDir: 0,
          crouch: false,
          jumpElapsed: null,
          raiseArmLeft: false,
          raiseArmRight: false,
          raiseLegLeft: false,
          raiseLegRight: false,
          lieSide: 1,
          walkTime: 0,
        },
      },
      1 / 60
    );
  }
  assert.ok(Math.abs(lieX.bodyAngle - -Math.PI / 2) < 0.12, 'X lays puppet with head on right');
  assert.ok(lieX.limbs.tanganKanan.angle > 1.1, 'X places right arm beside head');
});

test('PC control SPACE launches puppet high off-screen and lands back on floor', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const state = createInitialPhysicsState(cfg);
  let maxBodyY = state.bodyY;
  let landed = false;

  for (let i = 0; i < 240; i++) {
    const ev = stepPuppetPhysics(
      state,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
        pcInput: {
          moveDir: 0,
          crouch: false,
          jumpElapsed: null,
          superJumpTrigger: i === 0,
          superJumpActive: !landed,
          raiseArmLeft: false,
          raiseArmRight: false,
          raiseLegLeft: false,
          raiseLegRight: false,
          walkTime: 0,
        },
      },
      1 / 60
    );
    maxBodyY = Math.max(maxBodyY, state.bodyY);
    if (i > 20 && ev.landedImpact > 2.0) {
      landed = true;
    }
  }

  assert.ok(maxBodyY > cfg.body.baseWorldY + 9.0, `Expected high off-screen jump, maxBodyY=${maxBodyY}`);
  assert.ok(landed, 'Expected puppet to fall back down and hit stage floor');
  assert.ok(state.isGrounded, 'Puppet should rest grounded after landing');
});

test('computeDraggedLimbAngle respects clamp limits and grab offset', () => {
  const angle = computeDraggedLimbAngle(1, 2, 0, 1, 0, 0, -2, 2);
  assert.ok(Math.abs(angle - Math.PI / 4) < 1e-6);

  const clamped = computeDraggedLimbAngle(0, 10, 0, 0, 0, 0, -1, 1);
  assert.equal(clamped, 1);
});

test('haltPuppetMotion immediately zeroes all velocities, normalizes wrapped angle, and respects floorY', () => {
  const cfg = DEFAULT_RIG_CONFIG;
  const state = createInitialPhysicsState(cfg);

  state.bodyX = 0.85;
  state.bodyY = cfg.body.baseWorldY - 1.2;
  state.bodyAngle = Math.PI * 2 + 0.35;
  state.velX = 5.4;
  state.velY = 7.2;
  state.velAngle = -9.1;
  state.limbs.tanganKiri = { angle: -0.9, angularVel: 6.4 };
  state.limbs.tanganKanan = { angle: 1.1, angularVel: -4.2 };
  state.limbs.kakiKiri = { angle: -0.4, angularVel: 3.3 };
  state.limbs.kakiKanan = { angle: 0.5, angularVel: -5.1 };

  haltPuppetMotion(state, cfg);

  assert.equal(state.velX, 0);
  assert.equal(state.velY, 0);
  assert.equal(state.velAngle, 0);
  assert.equal(state.limbs.tanganKiri.angularVel, 0);
  assert.equal(state.limbs.tanganKanan.angularVel, 0);
  assert.equal(state.limbs.kakiKiri.angularVel, 0);
  assert.equal(state.limbs.kakiKanan.angularVel, 0);

  assert.ok(Math.abs(state.bodyAngle - 0.35) < 1e-6, `Expected normalized angle ~0.35, got ${state.bodyAngle}`);
  assert.equal(state.bodyX, 0.85);
  assert.equal(state.limbs.tanganKiri.angle, -0.9);

  const lowestY = computeLowestPuppetY(
    state.bodyY,
    state.bodyAngle,
    {
      tanganKiri: state.limbs.tanganKiri.angle,
      tanganKanan: state.limbs.tanganKanan.angle,
      kakiKiri: state.limbs.kakiKiri.angle,
      kakiKanan: state.limbs.kakiKanan.angle,
    },
    cfg
  );
  assert.ok(lowestY >= cfg.floorY - 1e-6, `Puppet must not sit below floorY, got ${lowestY}`);
});

test('centerPosition top, bottom, center, and off place puppet at distinct heights in gravity and rigid modes', () => {
  const cfg = DEFAULT_RIG_CONFIG;

  // 1. Gravity mode: Top Center lifts puppet up, Bottom Center lowers puppet down below Always Center
  const topState = createInitialPhysicsState(cfg);
  const centerState = createInitialPhysicsState(cfg);
  const bottomState = createInitialPhysicsState(cfg);

  for (let i = 0; i < 180; i++) {
    stepPuppetPhysics(
      topState,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        centerPosition: 'top',
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
      },
      1 / 60
    );
    stepPuppetPhysics(
      centerState,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        centerPosition: 'center',
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
      },
      1 / 60
    );
    stepPuppetPhysics(
      bottomState,
      cfg,
      {
        gravityEnabled: true,
        autoCenterEnabled: true,
        centerPosition: 'bottom',
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
      },
      1 / 60
    );
  }

  assert.ok(
    Math.abs(topState.bodyY - (cfg.body.baseWorldY + TOP_CENTER_OFFSET_Y)) < 0.08,
    `Top Center should lift puppet near ${(cfg.body.baseWorldY + TOP_CENTER_OFFSET_Y).toFixed(2)}, got ${topState.bodyY.toFixed(2)}`
  );
  assert.ok(
    centerState.bodyY > bottomState.bodyY + 1.0,
    `Always Center (${centerState.bodyY.toFixed(2)}) must be >1.0 unit higher than Bottom Center (${bottomState.bodyY.toFixed(2)})`
  );
  assert.ok(
    Math.abs(bottomState.bodyY - (cfg.body.baseWorldY + BOTTOM_CENTER_OFFSET_Y)) < 0.15,
    `Bottom Center should drop puppet near ${(cfg.body.baseWorldY + BOTTOM_CENTER_OFFSET_Y).toFixed(2)}, got ${bottomState.bodyY.toFixed(2)}`
  );

  // 2. Rigid mode: Top Center and Bottom Center still move puppet to distinct vertical positions
  const rigidBottom = createInitialPhysicsState(cfg);
  const rigidTop = createInitialPhysicsState(cfg);
  for (let i = 0; i < 120; i++) {
    stepPuppetPhysics(
      rigidBottom,
      cfg,
      {
        gravityEnabled: false,
        autoCenterEnabled: true,
        centerPosition: 'bottom',
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
      },
      1 / 60
    );
    stepPuppetPhysics(
      rigidTop,
      cfg,
      {
        gravityEnabled: false,
        autoCenterEnabled: true,
        centerPosition: 'top',
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
      },
      1 / 60
    );
  }
  assert.ok(
    rigidBottom.bodyY < cfg.body.baseWorldY - 1.0,
    `Rigid Bottom Center should pull puppet down, got ${rigidBottom.bodyY}`
  );
  assert.ok(
    rigidTop.bodyY > cfg.body.baseWorldY + 0.5,
    `Rigid Top Center should pull puppet up, got ${rigidTop.bodyY}`
  );

  // 3. Auto-center Off leaves puppet wherever placed even when centerPosition is bottom
  const offState = createInitialPhysicsState(cfg);
  offState.bodyX = -1.6;
  offState.bodyY = cfg.body.baseWorldY + 1.1;
  for (let i = 0; i < 60; i++) {
    stepPuppetPhysics(
      offState,
      cfg,
      {
        gravityEnabled: false,
        autoCenterEnabled: false,
        centerPosition: 'bottom',
        preset: 'none',
        presetTime: 0,
        dragTarget: null,
      },
      1 / 60
    );
  }
  assert.equal(offState.bodyX, -1.6);
  assert.equal(offState.bodyY, cfg.body.baseWorldY + 1.1);
});

