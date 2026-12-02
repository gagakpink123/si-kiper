import type { CalloutType } from './types';

export type CalloutHeadSide = 'right' | 'left';
export type CalloutPlacement = 'center' | CalloutHeadSide;
export type CalloutTailPlacement = 'bottom-center' | 'bottom-left' | 'bottom-right';

export interface CalloutAnchorLayout {
  placement: CalloutPlacement;
  tailPlacement: CalloutTailPlacement;
  /** Jarak tepi kiri (jika placement === 'right') atau pusat X (jika 'center') dalam px */
  leftPx?: number;
  /** Jarak tepi kanan (jika placement === 'left') dalam px */
  rightPx?: number;
  /** Koordinat Y anchor bawah balon (translateY(-100%)) atau pusat Y (jika 'center') dalam px */
  topPx: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function nextCalloutHeadSide(previous: CalloutHeadSide | null): CalloutHeadSide {
  return previous === 'right' ? 'left' : 'right';
}

export function resolveCalloutLayout(
  callout: CalloutType,
  alternatingSide: CalloutHeadSide,
  headX: number,
  headY: number,
  viewportW: number,
  viewportH: number
): CalloutAnchorLayout {
  const isPortrait = viewportH > viewportW;
  const isShortLandscape = viewportH <= 520 && viewportW > viewportH;

  if (callout === 'GILIRANMU!') {
    const topRatio = isShortLandscape ? 0.185 : isPortrait ? 0.36 : 0.2;
    return {
      placement: 'center',
      tailPlacement: 'bottom-center',
      leftPx: viewportW / 2,
      topPx: Math.round(viewportH * topRatio),
    };
  }

  // Karena anchor memakai translateY(-100%), batas minimum topPx harus memberi ruang bagi tinggi balon di bawah header/scoreboard
  const minTopAnchor = isShortLandscape ? 90 : 146;
  const maxTopAnchor = Math.max(minTopAnchor + 16, viewportH - (isShortLandscape ? 36 : 84));
  const vertOffset = clamp(viewportH * 0.022, 14, 26);
  const horizOffset = clamp(viewportW * 0.032, 22, 40);
  const topPx = clamp(headY - vertOffset, minTopAnchor, maxTopAnchor);
  const reserveWidth = isShortLandscape ? 168 : 206;
  const maxHorizontalOffset = Math.max(16, viewportW - reserveWidth);

  if (alternatingSide === 'right') {
    return {
      placement: 'right',
      tailPlacement: 'bottom-left',
      leftPx: clamp(headX + horizOffset, 12, maxHorizontalOffset),
      topPx,
    };
  }

  return {
    placement: 'left',
    tailPlacement: 'bottom-right',
    rightPx: clamp(viewportW - headX + horizOffset, 12, maxHorizontalOffset),
    topPx,
  };
}
