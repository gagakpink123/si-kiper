export type LimbId = 'tanganKiri' | 'tanganKanan' | 'kakiKiri' | 'kakiKanan';

export interface PxPoint {
  x: number;
  y: number;
}

export interface LimbRigConfig {
  id: LimbId;
  label: string;
  textureUrl: string;
  widthPx: number;
  heightPx: number;
  /** Koordinat (x, y) klep besi pada gambar badan+kepala (origin kiri-atas PNG) */
  attachPx: PxPoint;
  /** Koordinat (x, y) poros klep besi pada gambar anggota tubuh ini (origin kiri-atas PNG) */
  pivotPx: PxPoint;
  /** Offset kedalaman Z relatif terhadap badan (mencegah Z-fighting) */
  zOffset: number;
  /** Offset pusat massa (CoM) relatif terhadap poros pivot dalam pixel (Y+ ke bawah pada PNG) */
  comOffsetPx: PxPoint;
  /** Batas sudut rotasi lokal (radian) */
  minAngle: number;
  maxAngle: number;
  /** Kekakuan & redaman engsel klep besi */
  damping: number;
  inertiaLength: number;
  /** Titik terendah anggota tubuh relatif terhadap poros pivot dalam pixel (untuk kolisi lantai) */
  extremityPointsPx: PxPoint[];
}

export interface PuppetRigConfig {
  pixelsPerUnit: number;
  paperThickness: number;
  floorY: number;
  stageHalfWidth: number;
  body: {
    textureUrl: string;
    widthPx: number;
    heightPx: number;
    offsetInPreviewPx: PxPoint;
    baseWorldX: number;
    baseWorldY: number;
    z: number;
    bottomCornersPx: PxPoint[];
  };
  limbs: Record<LimbId, LimbRigConfig>;
}

export const PIXELS_PER_UNIT = 300;
export const LIMB_IDS: LimbId[] = ['kakiKiri', 'kakiKanan', 'tanganKiri', 'tanganKanan'];

const PREVIEW_W = 940;
const PREVIEW_H = 1329;
export const PREVIEW_REFERENCE_SIZE = { widthPx: PREVIEW_W, heightPx: PREVIEW_H };
const BADAN_W = 585;
const BADAN_H = 1160;
const BADAN_DX = 177;
const BADAN_DY = 0;

/**
 * Konfigurasi rigging & koordinat poros klep besi (dalam satuan pixel PNG asli)
 * yang sudah dikunci presisi.
 */
export const DEFAULT_RIG_CONFIG: PuppetRigConfig = {
  pixelsPerUnit: PIXELS_PER_UNIT,
  paperThickness: 0.02,
  floorY: 0,
  stageHalfWidth: 3.6,
  body: {
    textureUrl: '/assets/aistudio/badan_kepala_e5d30ce8.png',
    widthPx: BADAN_W,
    heightPx: BADAN_H,
    offsetInPreviewPx: { x: BADAN_DX, y: BADAN_DY },
    // Posisi pusat badan+kepala agar dasar preview menyentuh lantai y = 0
    baseWorldX: (BADAN_DX + BADAN_W / 2 - PREVIEW_W / 2) / PIXELS_PER_UNIT,
    baseWorldY: (PREVIEW_H - (BADAN_DY + BADAN_H / 2)) / PIXELS_PER_UNIT,
    z: 0,
    // Titik batas luar badan+kepala relatif terhadap pusat (termasuk kepala atas & telinga untuk pose terbalik/rebah)
    bottomCornersPx: [
      { x: -165, y: 560 },
      { x: 0, y: 565 },
      { x: 165, y: 560 },
      { x: -205, y: -320 },
      { x: 205, y: -320 },
      { x: -130, y: -520 },
      { x: 0, y: -575 },
      { x: 130, y: -520 },
    ],
  },
  limbs: {
    tanganKiri: {
      id: 'tanganKiri',
      label: 'Tangan Kiri',
      textureUrl: '/assets/aistudio/tangan_kiri_cf263b45.png',
      widthPx: 383,
      heightPx: 203,
      attachPx: { x: 154.89, y: 588.53 },
      pivotPx: { x: 331.88, y: 110.57 },
      zOffset: 0.078,
      comOffsetPx: { x: -170, y: 12 },
      minAngle: -1.48,
      maxAngle: 1.15,
      damping: 2.3,
      inertiaLength: 0.72,
      extremityPointsPx: [
        { x: -295, y: -55 },
        { x: -180, y: 65 },
      ],
    },
    tanganKanan: {
      id: 'tanganKanan',
      label: 'Tangan Kanan',
      textureUrl: '/assets/aistudio/tangan_kanan_d3e4fb90.png',
      widthPx: 383,
      heightPx: 203,
      attachPx: { x: 424.84, y: 588.57 },
      pivotPx: { x: 44.88, y: 110.57 },
      zOffset: 0.104,
      comOffsetPx: { x: 170, y: 12 },
      minAngle: -1.15,
      maxAngle: 1.48,
      damping: 2.3,
      inertiaLength: 0.72,
      extremityPointsPx: [
        { x: 295, y: -55 },
        { x: 180, y: 65 },
      ],
    },
    kakiKiri: {
      id: 'kakiKiri',
      label: 'Kaki Kiri',
      textureUrl: '/assets/aistudio/kaki_kiri_7e30e895.png',
      widthPx: 255,
      heightPx: 463,
      attachPx: { x: 188.88, y: 924.57 },
      pivotPx: { x: 187.89, y: 58.89 },
      zOffset: 0.03,
      comOffsetPx: { x: -62, y: 215 },
      minAngle: -Math.PI * 0.55,
      maxAngle: Math.PI * 0.65,
      damping: 2.6,
      inertiaLength: 0.86,
      extremityPointsPx: [
        { x: -165, y: 398 },
        { x: -10, y: 398 },
      ],
    },
    kakiKanan: {
      id: 'kakiKanan',
      label: 'Kaki Kanan',
      textureUrl: '/assets/aistudio/kaki_kanan_c7708f06.png',
      widthPx: 255,
      heightPx: 463,
      attachPx: { x: 392.88, y: 924.57 },
      pivotPx: { x: 62.89, y: 58.89 },
      zOffset: 0.054,
      comOffsetPx: { x: 62, y: 215 },
      minAngle: -Math.PI * 0.65,
      maxAngle: Math.PI * 0.55,
      damping: 2.6,
      inertiaLength: 0.86,
      extremityPointsPx: [
        { x: 10, y: 398 },
        { x: 165, y: 398 },
      ],
    },
  },
};

/**
 * Posisi lokal engsel klep besi relatif terhadap titik pusat grup badan+kepala.
 */
export function computeBodyJointLocalPos(
  attachPx: PxPoint,
  bodyWidthPx: number,
  bodyHeightPx: number,
  zOffset: number,
  ppu: number
): [number, number, number] {
  const x = (attachPx.x - bodyWidthPx / 2) / ppu;
  const y = -(attachPx.y - bodyHeightPx / 2) / ppu;
  return [x, y, zOffset];
}

/**
 * Offset pusat mesh anggota tubuh relatif terhadap poros pivot klep besi (0, 0).
 */
export function computeLimbMeshOffset(
  pivotPx: PxPoint,
  limbWidthPx: number,
  limbHeightPx: number,
  ppu: number
): [number, number, number] {
  const x = (limbWidthPx / 2 - pivotPx.x) / ppu;
  const y = -(limbHeightPx / 2 - pivotPx.y) / ppu;
  return [x, y, 0];
}

/**
 * Posisi poros pivot anggota tubuh di ruang dunia (X, Y) berdasarkan transformasi badan.
 */
export function computePivotWorldPos(
  bodyX: number,
  bodyY: number,
  bodyAngle: number,
  limb: LimbRigConfig,
  config: PuppetRigConfig
): PxPoint {
  const [lx, ly] = computeBodyJointLocalPos(
    limb.attachPx,
    config.body.widthPx,
    config.body.heightPx,
    limb.zOffset,
    config.pixelsPerUnit
  );
  const c = Math.cos(bodyAngle);
  const s = Math.sin(bodyAngle);
  return {
    x: bodyX + lx * c - ly * s,
    y: bodyY + lx * s + ly * c,
  };
}

/**
 * Sudut arah vektor pusat massa (CoM) anggota tubuh di ruang dunia (radian, 0 = +X, -PI/2 = bawah).
 */
export function computeLimbComWorldAngle(
  bodyAngle: number,
  limbAngle: number,
  comOffsetPx: PxPoint
): number {
  const baseComAngle = Math.atan2(-comOffsetPx.y, comOffsetPx.x);
  return bodyAngle + limbAngle + baseComAngle;
}

/**
 * Menghitung sudut lokal saat anggota tubuh menggantung lurus ke bawah oleh gravitasi.
 */
export function computeHangingLocalAngle(bodyAngle: number, comOffsetPx: PxPoint): number {
  const baseComAngle = Math.atan2(-comOffsetPx.y, comOffsetPx.x);
  let target = -Math.PI / 2 - bodyAngle - baseComAngle;
  while (target > Math.PI) target -= Math.PI * 2;
  while (target < -Math.PI) target += Math.PI * 2;
  return target;
}

/**
 * Menghitung koordinat Y terendah dari seluruh bagian wayang (sepatu/jubah) di ruang dunia.
 */
export function computeLowestPuppetY(
  bodyY: number,
  bodyAngle: number,
  limbAngles: Record<LimbId, number>,
  config: PuppetRigConfig
): number {
  const ppu = config.pixelsPerUnit;
  const cosB = Math.cos(bodyAngle);
  const sinB = Math.sin(bodyAngle);
  let minY = Infinity;

  for (const corner of config.body.bottomCornersPx) {
    const lx = corner.x / ppu;
    const ly = -corner.y / ppu;
    const wy = bodyY + lx * sinB + ly * cosB;
    if (wy < minY) minY = wy;
  }

  for (const id of LIMB_IDS) {
    const limb = config.limbs[id];
    const [jx, jy] = computeBodyJointLocalPos(
      limb.attachPx,
      config.body.widthPx,
      config.body.heightPx,
      limb.zOffset,
      ppu
    );
    const pivotWorldY = bodyY + jx * sinB + jy * cosB;
    const totalAngle = bodyAngle + limbAngles[id];
    const cosL = Math.cos(totalAngle);
    const sinL = Math.sin(totalAngle);

    for (const ext of limb.extremityPointsPx) {
      const ex = ext.x / ppu;
      const ey = -ext.y / ppu;
      const wy = pivotWorldY + ex * sinL + ey * cosL;
      if (wy < minY) minY = wy;
    }
  }

  return minY;
}
