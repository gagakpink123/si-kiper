import type { LimbId } from './rigConfig';

export type AnimationPreset =
  | 'none'
  // Gerakan Dasar
  | 'angguk'
  | 'melambaiKanan'
  | 'melambaiKiri'
  | 'kupuKupu'
  | 'tepukTangan'
  | 'gelengKepala'
  | 'pemanasan'
  | 'jalan'
  | 'lari'
  | 'lompat'
  | 'pukulKiri'
  | 'pukulKanan'
  | 'tendangKiri'
  | 'tendangKanan'
  // Gerakan Variasi & Rumit
  | 'joget'
  | 'senam'
  | 'silat'
  | 'terbang'
  | 'goyangKocak'
  | 'jogetItik'
  | 'robotLucu'
  | 'saltoKiri'
  | 'saltoKanan'
  | 'jalanTerbalik'
  | 'pestaGila'
  // Gerakan TikTok Viral
  | 'tiktokPargoy'
  | 'tiktokSlickback'
  | 'tiktokJedagJedug'
  // Gerakan Variasi Dangdut Remix Viral & Lucu
  | 'dangdutKopling'
  | 'dangdutKocok'
  | 'dangdutGergaji'
  | 'dangdutCendol'
  | 'dangdutPatahPatah'
  // Gerakan EDM Dance
  | 'edmSalto'
  | 'edmShuffle'
  | 'edmIndia';

export interface PresetPose {
  bodyXOffset: number;
  bodyYOffset: number;
  bodyAngle: number;
  limbs: Record<LimbId, number>;
}

export function evaluatePresetPose(preset: AnimationPreset, t: number): PresetPose {
  if (preset === 'angguk') {
    const nod = t * 5.5;
    const bounce = Math.abs(Math.sin(nod)) * 0.08;
    return {
      bodyXOffset: 0,
      bodyYOffset: bounce,
      bodyAngle: Math.sin(nod) * 0.09,
      limbs: {
        tanganKiri: 0.92 + Math.sin(nod) * 0.14,
        tanganKanan: -0.92 - Math.sin(nod) * 0.14,
        kakiKiri: 0.06,
        kakiKanan: -0.06,
      },
    };
  }

  if (preset === 'melambaiKanan') {
    const wave = t * 8.5;
    const breath = Math.sin(t * 2.4) * 0.035;
    return {
      bodyXOffset: 0,
      bodyYOffset: Math.max(0, breath),
      bodyAngle: 0.06 + Math.sin(t * 2.1) * 0.04,
      limbs: {
        tanganKiri: 1.08 + Math.sin(t * 2.1) * 0.04,
        tanganKanan: 0.62 + Math.sin(wave) * 0.42,
        kakiKiri: 0.1,
        kakiKanan: -0.1,
      },
    };
  }

  if (preset === 'melambaiKiri') {
    const wave = t * 8.5;
    const breath = Math.sin(t * 2.4) * 0.035;
    return {
      bodyXOffset: 0,
      bodyYOffset: Math.max(0, breath),
      bodyAngle: -0.06 - Math.sin(t * 2.1) * 0.04,
      limbs: {
        tanganKiri: -0.62 + Math.sin(wave) * 0.42,
        tanganKanan: -1.08 - Math.sin(t * 2.1) * 0.04,
        kakiKiri: 0.1,
        kakiKanan: -0.1,
      },
    };
  }

  if (preset === 'kupuKupu') {
    const flap = t * 6.4;
    const wing = Math.sin(flap);
    const lift = 0.16 + Math.sin(flap - 0.55) * 0.13;
    return {
      bodyXOffset: 0,
      bodyYOffset: Math.max(0, lift),
      bodyAngle: Math.sin(flap * 0.5) * 0.04,
      limbs: {
        tanganKiri: 0.12 - wing * 0.92,
        tanganKanan: -0.12 + wing * 0.92,
        kakiKiri: 0.14 - wing * 0.14,
        kakiKanan: -0.14 + wing * 0.14,
      },
    };
  }

  if (preset === 'tepukTangan') {
    const clap = t * 7.6;
    const close = (Math.sin(clap) + 1) * 0.5;
    return {
      bodyXOffset: 0,
      bodyYOffset: close * 0.11,
      bodyAngle: Math.sin(clap * 0.5) * 0.05,
      limbs: {
        tanganKiri: -0.82 + close * 0.92,
        tanganKanan: 0.82 - close * 0.92,
        kakiKiri: 0.1 - close * 0.12,
        kakiKanan: -0.1 + close * 0.12,
      },
    };
  }

  if (preset === 'gelengKepala') {
    const sway = Math.sin(t * 4.8);
    return {
      bodyXOffset: sway * 0.08,
      bodyYOffset: Math.abs(Math.cos(t * 4.8)) * 0.05,
      bodyAngle: sway * 0.28,
      limbs: {
        tanganKiri: 0.86 + sway * 0.22,
        tanganKanan: -0.86 + sway * 0.22,
        kakiKiri: 0.12 - sway * 0.1,
        kakiKanan: -0.12 - sway * 0.1,
      },
    };
  }

  if (preset === 'pemanasan') {
    const stretch = t * 3.4;
    const bend = Math.sin(stretch);
    const reach = (Math.cos(stretch * 2) + 1) * 0.5;
    return {
      bodyXOffset: bend * 0.14,
      bodyYOffset: reach * 0.16,
      bodyAngle: bend * 0.22,
      limbs: {
        tanganKiri: -0.35 - reach * 0.72 + bend * 0.25,
        tanganKanan: 0.35 + reach * 0.72 + bend * 0.25,
        kakiKiri: 0.26,
        kakiKanan: -0.26,
      },
    };
  }

  if (preset === 'jalan') {
    const step = t * 5.4;
    const swing = Math.sin(step);
    const bob = Math.abs(Math.sin(step)) * 0.13;
    return {
      bodyXOffset: Math.sin(step * 0.5) * 0.08,
      bodyYOffset: bob,
      bodyAngle: swing * 0.055,
      limbs: {
        tanganKiri: 0.72 + swing * 0.42,
        tanganKanan: -0.72 + swing * 0.42,
        kakiKiri: 0.12 - swing * 0.48,
        kakiKanan: -0.12 - swing * 0.48,
      },
    };
  }

  if (preset === 'lari') {
    const stride = t * 10.6;
    const swing = Math.sin(stride);
    const bounce = Math.abs(Math.sin(stride)) * 0.32;
    return {
      bodyXOffset: Math.sin(stride * 0.5) * 0.12,
      bodyYOffset: bounce,
      bodyAngle: -0.12 + swing * 0.08,
      limbs: {
        tanganKiri: 0.35 + swing * 0.78,
        tanganKanan: -0.35 + swing * 0.78,
        kakiKiri: 0.08 - swing * 0.82,
        kakiKanan: -0.08 - swing * 0.82,
      },
    };
  }

  if (preset === 'lompat') {
    const cycle = (t * 1.45) % 1;
    let bodyYOffset = 0;
    let bodyAngle = 0;
    let armL = 1.12;
    let armR = -1.12;
    let legL = 0.15;
    let legR = -0.15;

    if (cycle < 0.22) {
      const p = Math.sin((cycle / 0.22) * Math.PI);
      bodyYOffset = -0.02 * p;
      armL = 1.12 + 0.03 * p;
      armR = -1.12 - 0.03 * p;
      legL = 0.35 * p;
      legR = -0.35 * p;
    } else if (cycle < 0.78) {
      const u = (cycle - 0.22) / 0.56;
      const arc = 4 * u * (1 - u);
      bodyYOffset = 1.25 * arc;
      bodyAngle = Math.sin(u * Math.PI * 2) * 0.08;
      armL = -0.55 * arc + 1.12 * (1 - arc);
      armR = 0.55 * arc - 1.12 * (1 - arc);
      legL = -0.28 * arc;
      legR = 0.28 * arc;
    } else {
      const u = (cycle - 0.78) / 0.22;
      const settle = Math.sin(u * Math.PI) * Math.exp(-u * 2.5);
      bodyYOffset = 0.08 * settle;
      armL = 1.12 - 0.35 * settle;
      armR = -1.12 + 0.35 * settle;
    }

    return {
      bodyXOffset: 0,
      bodyYOffset,
      bodyAngle,
      limbs: {
        tanganKiri: armL,
        tanganKanan: armR,
        kakiKiri: legL,
        kakiKanan: legR,
      },
    };
  }

  if (preset === 'pukulKiri') {
    const cycle = (t * 2.1) % 1;
    const windup = cycle < 0.2 ? Math.sin((cycle / 0.2) * Math.PI) : 0;
    const jab =
      cycle >= 0.2 && cycle < 0.55
        ? Math.sin(((cycle - 0.2) / 0.35) * Math.PI)
        : 0;
    return {
      bodyXOffset: -0.16 * jab + 0.06 * windup,
      bodyYOffset: 0.06 * jab,
      bodyAngle: 0.18 * jab - 0.08 * windup,
      limbs: {
        tanganKiri: 0.42 + 0.55 * windup - 0.82 * jab,
        tanganKanan: -0.82 + 0.18 * jab,
        kakiKiri: 0.25 + 0.2 * jab,
        kakiKanan: -0.25 - 0.15 * jab,
      },
    };
  }

  if (preset === 'pukulKanan') {
    const cycle = (t * 2.1) % 1;
    const windup = cycle < 0.2 ? Math.sin((cycle / 0.2) * Math.PI) : 0;
    const jab =
      cycle >= 0.2 && cycle < 0.55
        ? Math.sin(((cycle - 0.2) / 0.35) * Math.PI)
        : 0;
    return {
      bodyXOffset: 0.16 * jab - 0.06 * windup,
      bodyYOffset: 0.06 * jab,
      bodyAngle: -0.18 * jab + 0.08 * windup,
      limbs: {
        tanganKiri: 0.82 - 0.18 * jab,
        tanganKanan: -0.42 - 0.55 * windup + 0.82 * jab,
        kakiKiri: 0.25 + 0.15 * jab,
        kakiKanan: -0.25 - 0.2 * jab,
      },
    };
  }

  if (preset === 'tendangKiri') {
    const cycle = (t * 1.35) % 1;
    const kick =
      cycle < 0.22
        ? Math.sin((cycle / 0.22) * (Math.PI / 2))
        : cycle < 0.45
          ? 1
          : cycle < 0.72
            ? Math.cos(((cycle - 0.45) / 0.27) * (Math.PI / 2))
            : 0;
    return {
      bodyXOffset: 0.12 * kick,
      bodyYOffset: 0.14 * kick,
      bodyAngle: -0.22 * kick,
      limbs: {
        tanganKiri: 0.45 - 0.85 * kick,
        tanganKanan: -0.65 - 0.35 * kick,
        kakiKiri: 0.15 - 1.48 * kick,
        kakiKanan: -0.18 - 0.12 * kick,
      },
    };
  }

  if (preset === 'tendangKanan') {
    const cycle = (t * 1.35) % 1;
    const kick =
      cycle < 0.22
        ? Math.sin((cycle / 0.22) * (Math.PI / 2))
        : cycle < 0.45
          ? 1
          : cycle < 0.72
            ? Math.cos(((cycle - 0.45) / 0.27) * (Math.PI / 2))
            : 0;
    return {
      bodyXOffset: -0.12 * kick,
      bodyYOffset: 0.14 * kick,
      bodyAngle: 0.22 * kick,
      limbs: {
        tanganKiri: 0.65 + 0.35 * kick,
        tanganKanan: -0.45 + 0.85 * kick,
        kakiKiri: 0.18 + 0.12 * kick,
        kakiKanan: -0.15 + 1.48 * kick,
      },
    };
  }

  if (preset === 'joget') {
    const beat = t * 7.2;
    const bounce = Math.abs(Math.sin(beat)) * 0.16;
    const sway = Math.sin(beat * 0.5) * 0.14;
    return {
      bodyXOffset: Math.sin(beat * 0.5) * 0.18,
      bodyYOffset: bounce,
      bodyAngle: sway,
      limbs: {
        tanganKiri: 0.25 + Math.sin(beat) * 0.55,
        tanganKanan: -0.25 + Math.sin(beat) * 0.55,
        kakiKiri: Math.max(-0.15, Math.sin(beat * 0.5) * 0.42),
        kakiKanan: Math.min(0.15, Math.sin(beat * 0.5) * 0.42),
      },
    };
  }

  if (preset === 'senam') {
    const tempo = t * 5.6;
    const open = (Math.sin(tempo) + 1) * 0.5;
    return {
      bodyXOffset: 0,
      bodyYOffset: open * 0.24,
      bodyAngle: Math.sin(tempo * 0.5) * 0.06,
      limbs: {
        tanganKiri: 1.05 - open * 1.85,
        tanganKanan: -1.05 + open * 1.85,
        kakiKiri: 0.12 - open * 0.42,
        kakiKanan: -0.12 + open * 0.42,
      },
    };
  }

  if (preset === 'silat') {
    const step = t * 4.4;
    const strike = Math.sin(step);
    const guard = Math.cos(step * 0.5);
    return {
      bodyXOffset: Math.sin(step * 0.5) * 0.16,
      bodyYOffset: Math.abs(Math.sin(step)) * 0.1,
      bodyAngle: -0.14 * strike,
      limbs: {
        tanganKiri: 0.1 + Math.max(0, strike) * -0.75 + Math.min(0, strike) * 0.65,
        tanganKanan: -0.1 + Math.max(0, -strike) * 0.75 + Math.min(0, -strike) * -0.65,
        kakiKiri: 0.28 + Math.max(0, guard) * 0.55,
        kakiKanan: -0.28 - Math.max(0, -guard) * 0.55,
      },
    };
  }

  if (preset === 'terbang') {
    const glide = t * 2.8;
    const hover = 0.72 + Math.sin(glide) * 0.18;
    return {
      bodyXOffset: Math.sin(glide * 0.7) * 0.22,
      bodyYOffset: hover,
      bodyAngle: Math.sin(glide * 0.7) * -0.18,
      limbs: {
        tanganKiri: -0.42 + Math.sin(glide * 1.4) * 0.22,
        tanganKanan: 0.42 - Math.sin(glide * 1.4) * 0.22,
        kakiKiri: 0.24 + Math.sin(glide * 1.2) * 0.18,
        kakiKanan: -0.24 + Math.cos(glide * 1.2) * 0.18,
      },
    };
  }

  if (preset === 'goyangKocak') {
    const fast = t * 11.5;
    return {
      bodyXOffset: Math.sin(fast * 0.5) * 0.15,
      bodyYOffset: Math.abs(Math.cos(fast)) * 0.12,
      bodyAngle: Math.sin(fast) * 0.22,
      limbs: {
        tanganKiri: 0.2 + Math.sin(fast * 1.2) * 0.95,
        tanganKanan: -0.2 + Math.cos(fast * 1.2) * 0.95,
        kakiKiri: 0.15 + Math.sin(fast * 0.8) * 0.5,
        kakiKanan: -0.15 + Math.cos(fast * 0.8) * 0.5,
      },
    };
  }

  if (preset === 'jogetItik') {
    const flap = t * 12.0;
    const waddle = t * 4.5;
    const flapWave = Math.sin(flap);
    return {
      bodyXOffset: Math.sin(waddle) * 0.24,
      bodyYOffset: Math.abs(Math.sin(waddle * 2)) * 0.18,
      bodyAngle: Math.sin(waddle) * 0.2,
      limbs: {
        tanganKiri: 0.05 + flapWave * 0.65,
        tanganKanan: -0.05 - flapWave * 0.65,
        kakiKiri: 0.25 + Math.sin(waddle) * 0.35,
        kakiKanan: -0.25 + Math.sin(waddle) * 0.35,
      },
    };
  }

  if (preset === 'robotLucu') {
    const stepIdx = Math.floor(t * 3.2);
    const phase = stepIdx % 4;
    const armPatternL = [0.0, -0.75, 0.85, -0.35][phase];
    const armPatternR = [-0.85, 0.0, 0.35, -0.95][phase];
    const legPatternL = [0.0, -0.45, 0.1, 0.35][phase];
    const legPatternR = [0.0, 0.1, 0.45, -0.35][phase];
    const tilt = [0.14, -0.14, 0.08, -0.08][phase];
    return {
      bodyXOffset: [0, 0.12, 0, -0.12][phase],
      bodyYOffset: phase % 2 === 1 ? 0.1 : 0,
      bodyAngle: tilt,
      limbs: {
        tanganKiri: armPatternL,
        tanganKanan: armPatternR,
        kakiKiri: legPatternL,
        kakiKanan: legPatternR,
      },
    };
  }

  if (preset === 'saltoKiri' || preset === 'saltoKanan') {
    const dir = preset === 'saltoKiri' ? 1 : -1;
    const rate = 0.82;
    const totalCycles = t * rate;
    const cycleIndex = Math.floor(totalCycles);
    const cycle = totalCycles - cycleIndex;

    let bodyYOffset = 0;
    let bodyXOffset = 0;
    let flipFraction = 0;
    let tuck = 0;

    if (cycle < 0.16) {
      const p = Math.sin((cycle / 0.16) * Math.PI);
      bodyYOffset = -0.02 * p;
      tuck = 0.2 * p;
    } else if (cycle < 0.82) {
      const u = (cycle - 0.16) / 0.66;
      const arc = 4 * u * (1 - u);
      bodyYOffset = 1.65 * arc;
      bodyXOffset = -dir * Math.sin(u * Math.PI) * 0.28;
      flipFraction = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      tuck = Math.sin(u * Math.PI);
    } else {
      const u = (cycle - 0.82) / 0.18;
      const settle = Math.sin(u * Math.PI) * Math.exp(-u * 2.2);
      bodyYOffset = 0.08 * settle;
      flipFraction = 1;
      tuck = 0.15 * settle;
    }

    return {
      bodyXOffset,
      bodyYOffset,
      bodyAngle: dir * (cycleIndex + flipFraction) * Math.PI * 2,
      limbs: {
        tanganKiri: 0.95 - tuck * 0.35,
        tanganKanan: -0.95 + tuck * 0.35,
        kakiKiri: 0.15 - tuck * 0.85,
        kakiKanan: -0.15 + tuck * 0.85,
      },
    };
  }

  if (preset === 'jalanTerbalik') {
    const step = t * 5.2;
    const swing = Math.sin(step);
    const hop = Math.abs(Math.sin(step)) * 0.1;
    return {
      bodyXOffset: Math.sin(step * 0.5) * 0.09,
      bodyYOffset: -0.22 + hop,
      bodyAngle: Math.PI + swing * 0.06,
      limbs: {
        tanganKiri: -1.18 + swing * 0.22,
        tanganKanan: 1.18 + swing * 0.22,
        kakiKiri: 0.2 + swing * 0.34,
        kakiKanan: -0.2 + swing * 0.34,
      },
    };
  }

  if (preset === 'pestaGila') {
    const beat = t * 8.8;
    const kickAlt = Math.sin(beat * 0.5);
    return {
      bodyXOffset: Math.sin(beat * 0.5) * 0.32,
      bodyYOffset: Math.abs(Math.sin(beat)) * 0.52,
      bodyAngle: Math.sin(beat * 0.75) * 0.28,
      limbs: {
        tanganKiri: -0.35 + Math.sin(beat * 1.5) * 0.95,
        tanganKanan: 0.35 + Math.cos(beat * 1.5) * 0.95,
        kakiKiri: Math.min(0.4, Math.max(-1.15, -0.35 + kickAlt * 0.8)),
        kakiKanan: Math.max(-0.4, Math.min(1.15, 0.35 + kickAlt * 0.8)),
      },
    };
  }

  if (preset === 'tiktokPargoy') {
    const beat = t * ((128 / 60) * Math.PI);
    const bounce = Math.abs(Math.sin(beat)) * 0.24;
    const sway = Math.sin(beat * 0.5);
    return {
      bodyXOffset: sway * 0.22,
      bodyYOffset: -0.06 + bounce,
      bodyAngle: sway * 0.16,
      limbs: {
        tanganKiri: 0.2 + Math.sin(beat) * 0.68,
        tanganKanan: -0.2 + Math.sin(beat) * 0.68,
        kakiKiri: 0.16 - sway * 0.38,
        kakiKanan: -0.16 - sway * 0.38,
      },
    };
  }

  if (preset === 'tiktokSlickback') {
    const beat = t * ((120 / 60) * Math.PI);
    const glide = Math.sin(beat * 0.5);
    const kickStep = Math.sin(beat * 2);
    return {
      bodyXOffset: glide * 0.45,
      bodyYOffset: 0.14 + Math.abs(Math.cos(beat * 2)) * 0.16,
      bodyAngle: -glide * 0.12,
      limbs: {
        tanganKiri: 0.42 + kickStep * 0.55,
        tanganKanan: -0.42 + kickStep * 0.55,
        kakiKiri: Math.max(-1.05, Math.min(0.42, -0.25 + kickStep * 0.72)),
        kakiKanan: Math.min(1.05, Math.max(-0.42, 0.25 + kickStep * 0.72)),
      },
    };
  }

  if (preset === 'tiktokJedagJedug') {
    const bps = 135 / 60;
    const beatIdx = Math.floor(t * bps);
    const phase = beatIdx % 4;
    const localBeat = (t * bps) % 1;
    const punch = Math.exp(-localBeat * 7.5);
    const bodyXPattern = [0.22, -0.22, 0.16, -0.16][phase];
    const bodyAnglePattern = [-0.22, 0.22, -0.14, 0.14][phase];
    const armLPattern = [-0.98, 0.75, -0.68, 0.32][phase];
    const armRPattern = [0.98, -0.32, 0.68, -0.75][phase];
    const legLPattern = [-0.62, 0.18, -0.42, 0.25][phase];
    const legRPattern = [0.18, 0.62, 0.25, -0.42][phase];
    return {
      bodyXOffset: bodyXPattern * (0.65 + 0.35 * punch),
      bodyYOffset: punch * 0.34,
      bodyAngle: bodyAnglePattern * (0.7 + 0.3 * punch),
      limbs: {
        tanganKiri: armLPattern,
        tanganKanan: armRPattern,
        kakiKiri: legLPattern,
        kakiKanan: legRPattern,
      },
    };
  }

  if (preset === 'dangdutKopling') {
    const beat = t * ((136 / 60) * Math.PI);
    const sway = Math.sin(beat * 0.5);
    const pump = Math.sin(beat * 2);
    return {
      bodyXOffset: sway * 0.24,
      bodyYOffset: Math.abs(Math.sin(beat)) * 0.2,
      bodyAngle: sway * 0.19,
      limbs: {
        tanganKiri: -0.3 + pump * 0.58,
        tanganKanan: 0.3 + pump * 0.58,
        kakiKiri: 0.2 - sway * 0.35,
        kakiKanan: -0.2 - sway * 0.35,
      },
    };
  }

  if (preset === 'dangdutKocok') {
    const fast = t * ((140 / 60) * Math.PI * 2);
    const drill = Math.sin(t * 2.6);
    return {
      bodyXOffset: Math.sin(fast * 0.5) * 0.16,
      bodyYOffset: 0.12 + drill * 0.18,
      bodyAngle: Math.sin(fast) * 0.22,
      limbs: {
        tanganKiri: -0.15 + Math.sin(fast * 0.5) * 0.85,
        tanganKanan: 0.15 + Math.cos(fast * 0.5) * 0.85,
        kakiKiri: 0.28 + Math.sin(fast * 0.5) * 0.42,
        kakiKanan: -0.28 - Math.sin(fast * 0.5) * 0.42,
      },
    };
  }

  if (preset === 'dangdutGergaji') {
    const beat = t * ((134 / 60) * Math.PI);
    const saw = Math.sin(beat);
    return {
      bodyXOffset: Math.sin(beat * 0.5) * 0.18,
      bodyYOffset: Math.abs(Math.cos(beat)) * 0.18,
      bodyAngle: -saw * 0.14,
      limbs: {
        tanganKiri: 0.1 + saw * 0.92,
        tanganKanan: -0.1 + saw * 0.92,
        kakiKiri: 0.18 - saw * 0.32,
        kakiKanan: -0.18 + saw * 0.32,
      },
    };
  }

  if (preset === 'dangdutCendol') {
    const beat = t * ((132 / 60) * Math.PI);
    const hop = Math.abs(Math.sin(beat));
    const clap = (Math.sin(beat * 2) + 1) * 0.5;
    return {
      bodyXOffset: Math.sin(beat * 0.5) * 0.28,
      bodyYOffset: hop * 0.36,
      bodyAngle: Math.sin(beat * 0.5) * 0.15,
      limbs: {
        tanganKiri: -1.1 + clap * 0.65,
        tanganKanan: 1.1 - clap * 0.65,
        kakiKiri: -0.12 - hop * 0.44,
        kakiKanan: 0.12 + hop * 0.44,
      },
    };
  }

  if (preset === 'dangdutPatahPatah') {
    const bps = 138 / 60;
    const step = Math.floor(t * bps * 2) % 4;
    const snap = Math.exp(-((t * bps * 2) % 1) * 8);
    return {
      bodyXOffset: [0.24, -0.24, 0, 0.18][step],
      bodyYOffset: snap * 0.28,
      bodyAngle: [-0.26, 0.26, 0.14, -0.2][step],
      limbs: {
        tanganKiri: [-0.95, 0.65, -0.45, 0.85][step],
        tanganKanan: [0.65, -0.95, 0.85, -0.45][step],
        kakiKiri: [-0.65, 0.25, -0.45, 0.15][step],
        kakiKanan: [0.25, 0.65, 0.15, -0.45][step],
      },
    };
  }

  if (preset === 'edmSalto') {
    const cycleRate = 128 / 60 / 4;
    const totalCycles = t * cycleRate;
    const cycleIndex = Math.floor(totalCycles);
    const cycle = totalCycles - cycleIndex;
    const beat = t * ((128 / 60) * Math.PI);

    if (cycle < 0.56) {
      const sway = Math.sin(beat * 0.5);
      return {
        bodyXOffset: sway * 0.2,
        bodyYOffset: Math.abs(Math.sin(beat)) * 0.22,
        bodyAngle: cycleIndex * Math.PI * 2 + sway * 0.14,
        limbs: {
          tanganKiri: -0.78 + Math.sin(beat) * 0.55,
          tanganKanan: 0.78 - Math.cos(beat) * 0.55,
          kakiKiri: 0.16 - Math.max(0, sway) * 0.36,
          kakiKanan: -0.16 + Math.max(0, -sway) * 0.36,
        },
      };
    }

    if (cycle < 0.66) {
      const p = Math.sin(((cycle - 0.56) / 0.1) * Math.PI);
      return {
        bodyXOffset: 0,
        bodyYOffset: -0.04 * p,
        bodyAngle: cycleIndex * Math.PI * 2 - 0.12 * p,
        limbs: {
          tanganKiri: 0.55 * p,
          tanganKanan: -0.55 * p,
          kakiKiri: 0.38 * p,
          kakiKanan: -0.38 * p,
        },
      };
    }

    if (cycle < 0.94) {
      const u = (cycle - 0.66) / 0.28;
      const arc = 4 * u * (1 - u);
      const flipFraction = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const tuck = Math.sin(u * Math.PI);
      return {
        bodyXOffset: Math.sin(u * Math.PI) * 0.24,
        bodyYOffset: 1.72 * arc,
        bodyAngle: (cycleIndex + flipFraction) * Math.PI * 2,
        limbs: {
          tanganKiri: -0.92 + tuck * 0.65,
          tanganKanan: 0.92 - tuck * 0.65,
          kakiKiri: -0.95 * tuck,
          kakiKanan: 0.95 * tuck,
        },
      };
    }

    const settleU = (cycle - 0.94) / 0.06;
    const settle = Math.sin(settleU * Math.PI) * Math.exp(-settleU * 1.8);
    return {
      bodyXOffset: 0,
      bodyYOffset: 0.1 * settle,
      bodyAngle: (cycleIndex + 1) * Math.PI * 2,
      limbs: {
        tanganKiri: -1.05,
        tanganKanan: 1.05,
        kakiKiri: 0.14,
        kakiKanan: -0.14,
      },
    };
  }

  if (preset === 'edmShuffle') {
    const beat = t * ((128 / 60) * Math.PI);
    const glide = Math.sin(beat * 0.5);
    const shuffleStep = Math.sin(beat * 2);
    return {
      bodyXOffset: glide * 0.34,
      bodyYOffset: 0.08 + Math.abs(Math.sin(beat * 2)) * 0.22,
      bodyAngle: -glide * 0.11,
      limbs: {
        tanganKiri: 0.52 + Math.sin(beat) * 0.56,
        tanganKanan: -0.52 + Math.sin(beat) * 0.56,
        kakiKiri: Math.max(-1.02, Math.min(0.42, -0.26 + shuffleStep * 0.7)),
        kakiKanan: Math.min(1.02, Math.max(-0.42, 0.26 + shuffleStep * 0.7)),
      },
    };
  }

  if (preset === 'edmIndia') {
    const beat = t * ((130 / 60) * Math.PI);
    const sway = Math.sin(beat * 0.5);
    const shoulderBounce = Math.sin(beat * 2);
    const kneeAlt = Math.sin(beat);
    return {
      bodyXOffset: sway * 0.26,
      bodyYOffset: Math.abs(shoulderBounce) * 0.18 + Math.abs(kneeAlt) * 0.1,
      bodyAngle: sway * 0.18 + shoulderBounce * 0.05,
      limbs: {
        tanganKiri: -0.82 + shoulderBounce * 0.42 + Math.cos(beat) * 0.2,
        tanganKanan: 0.82 - shoulderBounce * 0.42 + Math.cos(beat) * 0.2,
        kakiKiri: Math.max(-1.08, Math.min(0.32, -0.15 - Math.max(0, kneeAlt) * 0.85)),
        kakiKanan: Math.min(1.08, Math.max(-0.32, 0.15 + Math.max(0, -kneeAlt) * 0.85)),
      },
    };
  }

  return {
    bodyXOffset: 0,
    bodyYOffset: 0,
    bodyAngle: 0,
    limbs: {
      tanganKiri: 0,
      tanganKanan: 0,
      kakiKiri: 0,
      kakiKanan: 0,
    },
  };
}
