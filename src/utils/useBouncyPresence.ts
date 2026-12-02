import { useEffect, useState } from 'react';
import {
  type BouncyPresenceConfig,
  type BouncyStage,
  DEFAULT_MENU_BOUNCE,
  isBouncyExiting,
  isBouncyMounted,
  resolveNextBouncyStage,
} from './bouncyPresence';

export interface BouncyPresenceResult {
  mounted: boolean;
  exiting: boolean;
  stage: BouncyStage;
}

/**
 * Hook untuk menjaga komponen menu / modal / balon dialog tetap terpasang selama
 * animasi pop-up keluar (exit) berlangsung sebelum dilepas dari DOM.
 */
export function useBouncyPresence(
  open: boolean,
  config: BouncyPresenceConfig = DEFAULT_MENU_BOUNCE
): BouncyPresenceResult {
  const [stage, setStage] = useState<BouncyStage>(() => (open ? 'entering' : 'exited'));

  useEffect(() => {
    setStage((prev) => resolveNextBouncyStage(prev, open));
  }, [open]);

  useEffect(() => {
    if (stage === 'entering') {
      const id = window.setTimeout(() => {
        setStage((prev) => (prev === 'entering' ? 'entered' : prev));
      }, config.enterMs);
      return () => window.clearTimeout(id);
    }
    if (stage === 'exiting') {
      const id = window.setTimeout(() => {
        setStage((prev) => (prev === 'exiting' ? 'exited' : prev));
      }, config.exitMs);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [stage, config.enterMs, config.exitMs]);

  return {
    mounted: isBouncyMounted(stage),
    exiting: isBouncyExiting(stage),
    stage,
  };
}

/**
 * Menahan nilai non-null terakhir selama transisi keluar agar isi dialog/modal
 * tidak menghilang mendadak saat animasi keluar memantul dijalankan.
 */
export function useRetainedValue<T>(value: T | null, mounted: boolean): T | null {
  const [retained, setRetained] = useState<T | null>(value);

  useEffect(() => {
    if (value !== null) {
      setRetained(value);
    } else if (!mounted) {
      setRetained(null);
    }
  }, [value, mounted]);

  return value ?? (mounted ? retained : null);
}
