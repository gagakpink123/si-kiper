import { getDifficultyLabel, getModeLabel } from '../game/rules';
import type { MatchState } from '../game/types';
import { DEFAULT_MENU_BOUNCE } from '../utils/bouncyPresence';
import { useBouncyPresence, useRetainedValue } from '../utils/useBouncyPresence';
import { CopyrightBadge } from './CopyrightBadge';

interface PauseModalProps {
  open: boolean;
  onResume: () => void;
  onRestart: () => void;
  onExitToMenu: () => void;
}

export function PauseModal({
  open,
  onResume,
  onRestart,
  onExitToMenu,
}: PauseModalProps) {
  const presence = useBouncyPresence(open, DEFAULT_MENU_BOUNCE);
  if (!presence.mounted) return null;

  return (
    <div
      data-testid="pause-modal"
      className={`fixed inset-0 z-30 flex items-center justify-center bg-slate-950/50 p-4 ${
        presence.exiting
          ? 'pointer-events-none animate-backdrop-out'
          : 'animate-backdrop-in'
      }`}
    >
      <div
        className={`w-full max-w-sm rounded-3xl border-[3px] border-slate-900 bg-white p-6 text-center shadow-[0_8px_0_#0F172A] ${
          presence.exiting ? 'animate-menu-pop-out' : 'animate-menu-pop-in'
        }`}
      >
        <h2 className="font-display mb-2 text-2xl font-bold text-slate-900">
          Permainan Dijeda
        </h2>
        <p className="mb-5 text-sm text-slate-600">
          Tarik napas sejenak sebelum tendangan penalti berikutnya.
        </p>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="h-11 rounded-xl border-2 border-slate-900 bg-emerald-500 font-bold text-white shadow-[0_3px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
          >
            Lanjutkan
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="h-11 rounded-xl border-2 border-slate-900 bg-amber-300 font-bold text-slate-900 shadow-[0_3px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
          >
            Ulangi Pertandingan
          </button>
          <button
            type="button"
            onClick={onExitToMenu}
            className="h-11 rounded-xl border-2 border-slate-900 bg-slate-100 font-bold text-slate-800 shadow-[0_3px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
          >
            Kembali ke Menu
          </button>
        </div>
        <CopyrightBadge compact className="mt-4" />
      </div>
    </div>
  );
}

interface GameOverModalProps {
  open: boolean;
  match: MatchState;
  onPlayAgain: () => void;
  onExitToMenu: () => void;
}

export function GameOverModal({
  open,
  match,
  onPlayAgain,
  onExitToMenu,
}: GameOverModalProps) {
  const presence = useBouncyPresence(open, DEFAULT_MENU_BOUNCE);
  const displayMatch = useRetainedValue(open ? match : null, presence.mounted);
  if (!presence.mounted || !displayMatch) return null;

  const isVictory = displayMatch.winner === 'player';

  const headline = isVictory ? 'MENANG!' : 'KALAH!';
  const subtitle =
    displayMatch.mode === 'striker'
      ? isVictory
        ? 'Tendanganmu sukses menaklukkan kiper Angkrek!'
        : 'Angkrek Si-Kiper terlalu tangguh kali ini. Coba lagi!'
      : displayMatch.mode === 'keeper'
        ? isVictory
          ? 'Refleks Angkrek Si-Kipermu luar biasa!'
          : 'Tendangan lawan berhasil menembus gawang. Ayo balas!'
        : isVictory
          ? 'Juara Angkrek Si-Kiper!'
          : 'Lawan unggul dalam duel penalti kali ini.';

  return (
    <div
      data-testid="gameover-modal"
      className={`fixed inset-0 z-30 flex items-center justify-center bg-slate-950/55 p-4 ${
        presence.exiting
          ? 'pointer-events-none animate-backdrop-out'
          : 'animate-backdrop-in'
      }`}
    >
      <div
        className={`w-full max-w-md rounded-3xl border-[3px] border-slate-900 bg-white p-6 text-center shadow-[0_8px_0_#0F172A] ${
          presence.exiting ? 'animate-menu-pop-out' : 'animate-menu-pop-in'
        }`}
      >
        <p className="mb-1 text-xs font-bold text-slate-500">
          {getModeLabel(displayMatch.mode)} · {getDifficultyLabel(displayMatch.difficulty)}
          {displayMatch.suddenDeath ? ' · Sudden Death' : ''}
        </p>
        <h2
          className={`font-display mb-1 text-4xl font-bold ${
            isVictory ? 'text-emerald-600' : 'text-rose-500'
          }`}
        >
          {headline}
        </h2>
        <p className="mb-5 text-sm text-slate-600">{subtitle}</p>

        {/* Statistik Ringkas */}
        <div className="mb-6 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] font-bold text-slate-500">SKOR KAMU</div>
            <div className="font-mono-tabular mt-0.5 text-2xl font-bold text-emerald-600">
              {displayMatch.mode === 'keeper'
                ? displayMatch.stats.playerSaves
                : displayMatch.playerScore}
            </div>
          </div>
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] font-bold text-slate-500">
              {displayMatch.mode === 'striker' ? 'TEPISAN AI' : 'SKOR AI'}
            </div>
            <div className="font-mono-tabular mt-0.5 text-2xl font-bold text-rose-500">
              {displayMatch.mode === 'striker'
                ? displayMatch.stats.aiSaves
                : displayMatch.aiScore}
            </div>
          </div>
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] font-bold text-slate-500">RONDE</div>
            <div className="font-mono-tabular mt-0.5 text-2xl font-bold text-slate-800">
              {displayMatch.round}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="h-12 flex-1 rounded-xl border-2 border-slate-900 bg-emerald-500 font-bold text-white shadow-[0_4px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
          >
            Main Lagi
          </button>
          <button
            type="button"
            onClick={onExitToMenu}
            className="h-12 flex-1 rounded-xl border-2 border-slate-900 bg-amber-100 font-bold text-slate-900 shadow-[0_4px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
          >
            Kembali ke Menu
          </button>
        </div>
        <CopyrightBadge compact className="mt-4" />
      </div>
    </div>
  );
}
