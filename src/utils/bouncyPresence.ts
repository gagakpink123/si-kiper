export type BouncyStage = 'entering' | 'entered' | 'exiting' | 'exited';

export interface BouncyPresenceConfig {
  enterMs: number;
  exitMs: number;
}

export const DEFAULT_MENU_BOUNCE: BouncyPresenceConfig = {
  enterMs: 360,
  exitMs: 230,
};

export const DEFAULT_CALLOUT_BOUNCE: BouncyPresenceConfig = {
  enterMs: 340,
  exitMs: 220,
};

/**
 * Menentukan status transisi berikutnya secara murni ketika prop `open` berubah.
 */
export function resolveNextBouncyStage(
  current: BouncyStage,
  open: boolean
): BouncyStage {
  if (open) {
    return current === 'entered' ? 'entered' : 'entering';
  }
  if (current === 'exited') {
    return 'exited';
  }
  return 'exiting';
}

export function isBouncyMounted(stage: BouncyStage): boolean {
  return stage !== 'exited';
}

export function isBouncyExiting(stage: BouncyStage): boolean {
  return stage === 'exiting';
}
