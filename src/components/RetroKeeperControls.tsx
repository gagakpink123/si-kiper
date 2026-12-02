import { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeRetroJoystickState,
  diffJoystickDirections,
  type JoystickDirectionCode,
} from '../game/retroJoystick';

interface RetroKeeperControlsProps {
  onVirtualKeyChange: (code: string, pressed: boolean) => void;
}

export function RetroKeeperControls({ onVirtualKeyChange }: RetroKeeperControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const heldDirectionsRef = useRef<JoystickDirectionCode[]>([]);
  const tapHandledAtRef = useRef<Record<string, number>>({});

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activeDirs, setActiveDirs] = useState<ReadonlyArray<JoystickDirectionCode>>([]);

  const syncJoystickDirections = useCallback(
    (nextDirs: JoystickDirectionCode[]) => {
      const changes = diffJoystickDirections(heldDirectionsRef.current, nextDirs);
      for (const ch of changes) {
        onVirtualKeyChange(ch.code, ch.pressed);
      }
      heldDirectionsRef.current = nextDirs;
      setActiveDirs(nextDirs);
    },
    [onVirtualKeyChange]
  );

  const releaseJoystick = useCallback(() => {
    activePointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    if (heldDirectionsRef.current.length > 0) {
      syncJoystickDirections([]);
    }
  }, [syncJoystickDirections]);

  const heldButtonsRef = useRef<Set<string>>(new Set());

  const setButtonHeld = useCallback(
    (code: string, pressed: boolean) => {
      if (pressed) heldButtonsRef.current.add(code);
      else heldButtonsRef.current.delete(code);
      onVirtualKeyChange(code, pressed);
    },
    [onVirtualKeyChange]
  );

  useEffect(() => {
    const handleBlur = () => {
      releaseJoystick();
      for (const code of heldButtonsRef.current) {
        onVirtualKeyChange(code, false);
      }
      heldButtonsRef.current.clear();
    };
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('blur', handleBlur);
      for (const code of heldDirectionsRef.current) {
        onVirtualKeyChange(code, false);
      }
      heldDirectionsRef.current = [];
      for (const code of heldButtonsRef.current) {
        onVirtualKeyChange(code, false);
      }
      heldButtonsRef.current.clear();
    };
  }, [onVirtualKeyChange, releaseJoystick]);

  const updateJoystickFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const maxRadius = Math.max(24, rect.width * 0.34);

      const state = computeRetroJoystickState(clientX - centerX, clientY - centerY, maxRadius);
      setKnobOffset({ x: state.knobX, y: state.knobY });
      syncJoystickDirections(state.directions);
    },
    [syncJoystickDirections]
  );

  const makeHoldProps = (code: string) => ({
    draggable: false,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onDragStart: (e: React.DragEvent) => e.preventDefault(),
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Abaikan jika pointer capture tidak didukung
      }
      setButtonHeld(code, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Abaikan
      }
      setButtonHeld(code, false);
    },
    onPointerCancel: () => setButtonHeld(code, false),
  });

  const makeTapProps = (code: string) => ({
    draggable: false,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onDragStart: (e: React.DragEvent) => e.preventDefault(),
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      tapHandledAtRef.current[code] = performance.now();
      setButtonHeld(code, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setButtonHeld(code, false);
    },
    onPointerLeave: () => setButtonHeld(code, false),
    onPointerCancel: () => setButtonHeld(code, false),
    onClick: () => {
      const last = tapHandledAtRef.current[code] ?? 0;
      if (performance.now() - last < 450) return;
      setButtonHeld(code, true);
      window.setTimeout(() => setButtonHeld(code, false), 65);
    },
  });

  const isUp = activeDirs.includes('ArrowUp');
  const isDown = activeDirs.includes('ArrowDown');
  const isLeft = activeDirs.includes('ArrowLeft');
  const isRight = activeDirs.includes('ArrowRight');

  return (
    <div
      data-testid="keeper-touch-controls"
      onContextMenu={(e) => e.preventDefault()}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 pb-3 sm:px-5 sm:pb-4 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:pb-2"
    >
      {/* Kiri Bawah: Floating Joystick Konsol Retro (Neobrutalism Sederhana) */}
      <div className="pointer-events-auto flex flex-col items-center gap-1 select-none touch-none">
        <div
          ref={padRef}
          data-testid="retro-joystick"
          role="application"
          aria-label="Joystick Gerak Kiper"
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            activePointerIdRef.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Abaikan jika pointer capture tidak didukung
            }
            updateJoystickFromClientPoint(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (activePointerIdRef.current !== e.pointerId) return;
            e.preventDefault();
            e.stopPropagation();
            updateJoystickFromClientPoint(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (activePointerIdRef.current !== e.pointerId) return;
            e.preventDefault();
            e.stopPropagation();
            try {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            } catch {
              // Abaikan
            }
            releaseJoystick();
          }}
          onPointerCancel={(e) => {
            if (activePointerIdRef.current !== e.pointerId) return;
            releaseJoystick();
          }}
          className="relative flex h-[112px] w-[112px] cursor-grab items-center justify-center rounded-full border-[3px] border-slate-950 bg-[#FFFDF7] shadow-[4px_5px_0_#0F172A] active:cursor-grabbing sm:h-[126px] sm:w-[126px] [@media(max-height:520px)]:h-[98px] [@media(max-height:520px)]:w-[98px]"
        >
          {/* Ring lintasan dalam ala kontroler konsol retro */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2.5 rounded-full border-2 border-slate-950/75 bg-[#E2E8F0]"
          />

          {/* Garis salib retro */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-3.5 bottom-3.5 w-[2px] -translate-x-1/2 bg-slate-950/20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 right-3.5 h-[2px] -translate-y-1/2 bg-slate-950/20"
          />

          {/* Indikator 4 arah aktif */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 rounded border border-slate-950 px-1 text-[10px] leading-none font-black ${
              isUp ? 'bg-[#FACC15] text-slate-950' : 'border-transparent text-slate-600'
            }`}
          >
            ▲
          </span>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded border border-slate-950 px-1 text-[10px] leading-none font-black ${
              isDown ? 'bg-[#FACC15] text-slate-950' : 'border-transparent text-slate-600'
            }`}
          >
            ▼
          </span>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 rounded border border-slate-950 px-1 text-[10px] leading-none font-black ${
              isLeft ? 'bg-[#FACC15] text-slate-950' : 'border-transparent text-slate-600'
            }`}
          >
            ◀
          </span>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 rounded border border-slate-950 px-1 text-[10px] leading-none font-black ${
              isRight ? 'bg-[#FACC15] text-slate-950' : 'border-transparent text-slate-600'
            }`}
          >
            ▶
          </span>

          {/* Kepala Tuas Joystick Retro */}
          <div
            data-testid="retro-joystick-knob"
            style={{
              transform: `translate3d(${knobOffset.x.toFixed(1)}px, ${knobOffset.y.toFixed(1)}px, 0)`,
            }}
            className="pointer-events-none relative flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-slate-950 bg-[#FB7185] shadow-[2px_3px_0_#0F172A] sm:h-12 sm:w-12 [@media(max-height:520px)]:h-9 [@media(max-height:520px)]:w-9"
          >
            <span
              aria-hidden="true"
              className="h-3 w-3 -translate-x-1 -translate-y-1 rounded-full bg-white/75"
            />
          </div>
        </div>
      </div>

      {/* Kanan Bawah: Pod Tombol Aksi Konsol Retro (Neobrutalism Sederhana) */}
      <div
        data-testid="retro-action-pad"
        onContextMenu={(e) => e.preventDefault()}
        className="pointer-events-auto flex select-none touch-none flex-col gap-1.5 rounded-2xl border-[3px] border-slate-950 bg-[#FFFDF7] p-2 shadow-[4px_5px_0_#0F172A] sm:p-2.5 [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:p-1.5"
      >
        {/* Tombol Bahu L / R: Mistar & Tiduran */}
        <div className="grid grid-cols-2 gap-1.5 [@media(max-height:520px)]:gap-1">
          <button
            type="button"
            data-testid="keeper-crossbar-btn"
            {...makeTapProps('KeyC')}
            className="h-7 rounded-lg border-[2.5px] border-slate-950 bg-[#7DD3FC] px-2 text-[10px] font-black tracking-tight whitespace-nowrap text-slate-950 shadow-[2px_3px_0_#0F172A] active:translate-x-[1px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0F172A] sm:h-8 sm:px-2.5 sm:text-[11px] [@media(max-height:520px)]:h-6 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:text-[10px]"
          >
            L · Mistar
          </button>
          <button
            type="button"
            data-testid="keeper-lie-btn"
            {...makeTapProps('KeyZ')}
            className="h-7 rounded-lg border-[2.5px] border-slate-950 bg-[#FDA4AF] px-2 text-[10px] font-black tracking-tight whitespace-nowrap text-slate-950 shadow-[2px_3px_0_#0F172A] active:translate-x-[1px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0F172A] sm:h-8 sm:px-2.5 sm:text-[11px] [@media(max-height:520px)]:h-6 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:text-[10px]"
          >
            R · Tiduran
          </button>
        </div>

        {/* Cluster 4 Tombol Aksi Retro (Tangan, Salto, Kaki, Aksi) */}
        <div className="grid grid-cols-2 gap-1.5 [@media(max-height:520px)]:gap-1">
          <button
            type="button"
            data-testid="keeper-hands-btn"
            {...makeHoldProps('KeyE')}
            className="h-9 rounded-xl border-[2.5px] border-slate-950 bg-[#6EE7B7] px-2.5 text-[11px] font-black whitespace-nowrap text-slate-950 shadow-[2px_3px_0_#0F172A] active:translate-x-[1px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0F172A] sm:h-10 sm:px-3 sm:text-xs [@media(max-height:520px)]:h-8 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:text-[10px]"
          >
            Tangan (E)
          </button>
          <button
            type="button"
            data-testid="keeper-salto-btn"
            {...makeTapProps('KeyR')}
            className="h-9 rounded-xl border-[2.5px] border-slate-950 bg-[#DDD6FE] px-2.5 text-[11px] font-black whitespace-nowrap text-slate-950 shadow-[2px_3px_0_#0F172A] active:translate-x-[1px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0F172A] sm:h-10 sm:px-3 sm:text-xs [@media(max-height:520px)]:h-8 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:text-[10px]"
          >
            Salto (R)
          </button>
          <button
            type="button"
            data-testid="keeper-legs-btn"
            {...makeHoldProps('KeyD')}
            className="h-9 rounded-xl border-[2.5px] border-slate-950 bg-[#FDE047] px-2.5 text-[11px] font-black whitespace-nowrap text-slate-950 shadow-[2px_3px_0_#0F172A] active:translate-x-[1px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0F172A] sm:h-10 sm:px-3 sm:text-xs [@media(max-height:520px)]:h-8 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:text-[10px]"
          >
            Kaki (D)
          </button>
          <button
            type="button"
            data-testid="keeper-antics-btn"
            {...makeHoldProps('KeyF')}
            className="h-9 rounded-xl border-[2.5px] border-slate-950 bg-[#F9A8D4] px-2.5 text-[11px] font-black whitespace-nowrap text-slate-950 shadow-[2px_3px_0_#0F172A] active:translate-x-[1px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0F172A] sm:h-10 sm:px-3 sm:text-xs [@media(max-height:520px)]:h-8 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:text-[10px]"
          >
            Aksi (F)
          </button>
        </div>
      </div>
    </div>
  );
}
