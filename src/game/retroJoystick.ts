export type JoystickDirectionCode = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';

export const JOYSTICK_DIRECTION_CODES: ReadonlyArray<JoystickDirectionCode> = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
];

export interface RetroJoystickOutput {
  knobX: number;
  knobY: number;
  normX: number;
  normY: number;
  directions: JoystickDirectionCode[];
}

/**
 * Mengubah koordinat drag/sentuhan relatif terhadap pusat joystick retro menjadi
 * posisi knob terklamp dalam lingkaran serta daftar tombol arah aktif (mendukung 8 arah).
 */
export function computeRetroJoystickState(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzoneRatio = 0.25,
  axisThreshold = 0.36
): RetroJoystickOutput {
  const safeMax = Math.max(1, maxRadius);
  const dist = Math.hypot(dx, dy);

  if (dist < 1e-4) {
    return {
      knobX: 0,
      knobY: 0,
      normX: 0,
      normY: 0,
      directions: [],
    };
  }

  const clampedDist = Math.min(dist, safeMax);
  const scale = clampedDist / dist;
  const knobX = dx * scale;
  const knobY = dy * scale;

  const magRatio = clampedDist / safeMax;
  const normX = knobX / safeMax;
  const normY = knobY / safeMax;

  if (magRatio < deadzoneRatio) {
    return {
      knobX,
      knobY,
      normX,
      normY,
      directions: [],
    };
  }

  // Gunakan vektor satuan arah agar diagonal (mis. kiri-atas) aktif seimbang
  const unitX = dx / dist;
  const unitY = dy / dist;
  const directions: JoystickDirectionCode[] = [];

  if (unitX <= -axisThreshold) {
    directions.push('ArrowLeft');
  } else if (unitX >= axisThreshold) {
    directions.push('ArrowRight');
  }

  if (unitY <= -axisThreshold) {
    directions.push('ArrowUp');
  } else if (unitY >= axisThreshold) {
    directions.push('ArrowDown');
  }

  return {
    knobX,
    knobY,
    normX,
    normY,
    directions,
  };
}

/**
 * Menghitung perubahan tombol arah dari frame sebelumnya ke frame sekarang agar
 * hanya tombol yang berubah statusnya yang dikirim ke pengelola input virtual.
 */
export function diffJoystickDirections(
  prev: ReadonlyArray<JoystickDirectionCode>,
  next: ReadonlyArray<JoystickDirectionCode>
): Array<{ code: JoystickDirectionCode; pressed: boolean }> {
  const prevSet = new Set(prev);
  const nextSet = new Set(next);
  const changes: Array<{ code: JoystickDirectionCode; pressed: boolean }> = [];

  for (const code of JOYSTICK_DIRECTION_CODES) {
    const wasDown = prevSet.has(code);
    const isDown = nextSet.has(code);
    if (wasDown !== isDown) {
      changes.push({ code, pressed: isDown });
    }
  }

  return changes;
}
