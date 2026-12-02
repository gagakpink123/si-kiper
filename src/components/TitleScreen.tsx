import {
  ChevronRight,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getModeLabel } from '../game/rules';
import type { DifficultyLevel, GameMode } from '../game/types';
import { DEFAULT_MENU_BOUNCE } from '../utils/bouncyPresence';
import { useBouncyPresence, useRetainedValue } from '../utils/useBouncyPresence';
import { GameLogo } from './GameLogo';

interface TitleScreenProps {
  open: boolean;
  difficulty: DifficultyLevel;
  muted: boolean;
  isFullscreen: boolean;
  sfxVolume: number;
  ambienceVolume: number;
  onStartMode: (mode: GameMode, difficulty: DifficultyLevel) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onChangeSfxVolume: (v: number) => void;
  onChangeAmbienceVolume: (v: number) => void;
}

const DIFFICULTIES: Array<{
  id: DifficultyLevel;
  label: string;
  desc: string;
  cardClass: string;
  badgeClass: string;
}> = [
  {
    id: 'easy',
    label: 'Mudah',
    desc: 'Gerak santai, cocok untuk pemanasan.',
    cardClass: 'bg-emerald-100 hover:bg-emerald-200 text-slate-950',
    badgeClass: 'bg-emerald-500 text-white',
  },
  {
    id: 'medium',
    label: 'Sedang',
    desc: 'Refleks cepat dengan jurus kecepatan super.',
    cardClass: 'bg-amber-200 hover:bg-amber-300 text-slate-950',
    badgeClass: 'bg-amber-500 text-slate-950',
  },
  {
    id: 'hard',
    label: 'Sulit',
    desc: 'Kecepatan kilat, mistar gawang & aksi penuh!',
    cardClass: 'bg-rose-500 hover:bg-rose-600 text-white',
    badgeClass: 'bg-slate-900 text-amber-300',
  },
];

const MODE_CARDS: Array<{
  id: GameMode;
  title: string;
  subtitle: string;
  surfaceClass: string;
  iconBgClass: string;
  accentTextClass: string;
}> = [
  {
    id: 'striker',
    title: '1. Penendang',
    subtitle: 'Serang & cetak gol',
    surfaceClass: 'bg-[#6EE7B7] hover:bg-[#34D399]',
    iconBgClass: 'bg-[#FDE047]',
    accentTextClass: 'text-emerald-950',
  },
  {
    id: 'keeper',
    title: '2. Penjaga Gawang',
    subtitle: 'Tepis & jurus konyol',
    surfaceClass: 'bg-[#FDE047] hover:bg-[#FACC15]',
    iconBgClass: 'bg-[#FF8FAB]',
    accentTextClass: 'text-amber-950',
  },
  {
    id: 'duel',
    title: '3. Bergantian',
    subtitle: 'Duel penalti 10 ronde',
    surfaceClass: 'bg-[#7DD3FC] hover:bg-[#38BDF8]',
    iconBgClass: 'bg-[#DDD6FE]',
    accentTextClass: 'text-sky-950',
  },
];

function ModeKawaiiIcon({ mode }: { mode: GameMode }) {
  if (mode === 'striker') {
    return (
      <svg viewBox="0 0 28 28" className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true">
        <circle cx="14" cy="14" r="10.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.4" />
        <polygon points="14,9 18.2,12.1 16.6,17 11.4,17 9.8,12.1" fill="#0F172A" />
        <path
          d="M14 9 L14 4 M18.2 12.1 L23 10.5 M16.6 17 L19.8 21.8 M11.4 17 L8.2 21.8 M9.8 12.1 L5 10.5"
          stroke="#0F172A"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (mode === 'keeper') {
    return (
      <svg viewBox="0 0 28 28" className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true">
        <path
          d="M8 20 L8 11 C8 9 10.5 9 10.5 11 L10.5 6.5 C10.5 4.5 13 4.5 13 6.5 L13 5.5 C13 3.5 15.8 3.5 15.8 5.5 L15.8 7 C15.8 5 18.5 5 18.5 7 L18.5 12.5 L20.8 10.5 C22.5 9 24.4 11 22.8 13.5 L19 20 Z"
          fill="#FB923C"
          stroke="#0F172A"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <rect
          x="8.5"
          y="20"
          width="10.5"
          height="4"
          rx="1.6"
          fill="#FFFFFF"
          stroke="#0F172A"
          strokeWidth="2"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true">
      <path
        d="M6 21 L19 8 L22 5 L20 10 L8 22 Z"
        fill="#FACC15"
        stroke="#0F172A"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M22 21 L9 8 L6 5 L8 10 L20 22 Z"
        fill="#FB7185"
        stroke="#0F172A"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="14" r="2.6" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.8" />
    </svg>
  );
}

export function TitleScreen({
  open,
  difficulty,
  muted,
  isFullscreen,
  sfxVolume,
  ambienceVolume,
  onStartMode,
  onToggleMute,
  onToggleFullscreen,
  onChangeSfxVolume,
  onChangeAmbienceVolume,
}: TitleScreenProps) {
  const [audioOpen, setAudioOpen] = useState(false);
  const [pendingMode, setPendingMode] = useState<GameMode | null>(null);

  const screenPresence = useBouncyPresence(open, DEFAULT_MENU_BOUNCE);
  const audioPresence = useBouncyPresence(open && audioOpen, DEFAULT_MENU_BOUNCE);
  const difficultyPresence = useBouncyPresence(
    open && pendingMode !== null,
    DEFAULT_MENU_BOUNCE
  );
  const visiblePendingMode = useRetainedValue(pendingMode, difficultyPresence.mounted);

  useEffect(() => {
    if (!open) {
      setAudioOpen(false);
      setPendingMode(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'Escape' && pendingMode) {
        e.preventDefault();
        setPendingMode(null);
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!pendingMode) {
          setPendingMode('striker');
        } else {
          onStartMode(pendingMode, difficulty);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, pendingMode, difficulty, onStartMode]);

  if (!screenPresence.mounted) return null;

  const isClosingScreen = screenPresence.exiting;

  return (
    <div
      data-testid="title-screen"
      className={`pointer-events-none fixed inset-0 z-20 flex flex-col justify-between ${
        isClosingScreen ? 'animate-backdrop-out' : ''
      }`}
    >
      {/* Bagian Atas: Tombol Utilitas + Logo Lencana Kawaii Vektor Datar + Bola Berotasi */}
      <div className="relative flex w-full flex-col items-center px-3 pt-2.5 sm:px-5 sm:pt-4 [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:items-center [@media(max-height:520px)]:justify-between [@media(max-height:520px)]:pt-2">
        {/* Tombol Audio & Fullscreen di Kanan Atas */}
        <div
          className={`relative z-30 flex items-center gap-1.5 self-end sm:absolute sm:right-5 sm:top-4 [@media(max-height:520px)]:order-2 [@media(max-height:520px)]:self-auto ${
            isClosingScreen ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Nyalakan Suara' : 'Bisukan Suara'}
            className="flex h-8 items-center gap-1.5 rounded-xl border-2 border-slate-900 bg-[#FFFDF7] px-2.5 text-xs font-bold text-slate-900 shadow-[0_3px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 sm:h-9 sm:px-3"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-500" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-600" />
            )}
            <span className="whitespace-nowrap [@media(max-height:520px)]:hidden">
              {muted ? 'Suara Mati' : 'Suara Aktif'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAudioOpen((v) => !v)}
            aria-label="Pengaturan Volume Audio"
            aria-expanded={audioOpen}
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-900 bg-[#FFFDF7] text-slate-900 shadow-[0_3px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 sm:h-9 sm:w-9"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          <button
            type="button"
            data-testid="fullscreen-btn"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
            aria-pressed={isFullscreen}
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-900 bg-[#FFFDF7] text-slate-900 shadow-[0_3px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 sm:h-9 sm:w-9"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4 text-sky-600" />
            ) : (
              <Maximize2 className="h-4 w-4 text-slate-900" />
            )}
          </button>

          {audioPresence.mounted && (
            <div
              data-testid="title-audio-menu"
              className={`absolute right-0 top-10 z-30 w-72 origin-top-right rounded-2xl border-2 border-slate-900 bg-[#FFFDF7] p-3.5 shadow-[0_5px_0_#0F172A] sm:w-80 ${
                audioPresence.exiting
                  ? 'pointer-events-none animate-menu-pop-out'
                  : 'animate-menu-pop-in'
              }`}
            >
              <p className="mb-2.5 text-xs font-bold tracking-wide text-slate-600">
                Pengaturan Audio Stereo
              </p>
              <label className="mb-2.5 block">
                <span className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                  <span>Efek Suara & Teriakan</span>
                  <span className="font-mono-tabular">{Math.round(sfxVolume * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(sfxVolume * 100)}
                  onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
                  className="h-2 w-full cursor-pointer accent-amber-500"
                />
              </label>
              <label className="mb-2 block">
                <span className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                  <span>Sound Horeg Malang (Stereo)</span>
                  <span className="font-mono-tabular">{Math.round(ambienceVolume * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(ambienceVolume * 100)}
                  onChange={(e) => onChangeAmbienceVolume(Number(e.target.value) / 100)}
                  className="h-2 w-full cursor-pointer accent-emerald-500"
                />
              </label>
              <p className="text-[10px] leading-tight text-slate-500">
                🔊 Dentuman sub-bass horeg glerr bergetar & parade penari beserta massa berbendera
              </p>
            </div>
          )}
        </div>

        {/* Logo Lencana Kawaii Gaya Vektor Kartun Datar + Tipografi Tebal Timbul + Bola Berotasi */}
        <div
          className={`relative mt-2 flex items-center justify-center sm:mt-0 [@media(max-height:520px)]:order-1 [@media(max-height:520px)]:mt-0 ${
            isClosingScreen ? 'pointer-events-none animate-menu-pop-out' : 'pointer-events-auto animate-menu-pop-in'
          }`}
        >
          <GameLogo />
        </div>
      </div>

      {/* Bagian Bawah: Jendela Menu Kawaii Neobrutalism + Ribbon "Pilih Mode Game" + Footer */}
      <div className="flex w-full flex-col items-center">
        <div
          className={`mx-auto w-full max-w-[680px] px-2.5 pb-2 pt-3 sm:px-4 [@media(max-height:520px)]:max-w-3xl [@media(max-height:520px)]:pb-1 [@media(max-height:520px)]:pt-2 ${
            isClosingScreen ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          <section
            data-testid="mode-select-window"
            aria-label="Pilih Mode Game"
            className={`relative origin-bottom rounded-[22px] border-[3px] border-slate-950 bg-[#FFF8DC] px-2 pb-2 pt-4 shadow-[5px_6px_0_#0F172A] sm:rounded-[26px] sm:px-3.5 sm:pb-3 sm:pt-5 [@media(max-height:520px)]:rounded-2xl [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:pb-1.5 [@media(max-height:520px)]:pt-3.5 ${
              isClosingScreen ? 'animate-menu-pop-out' : 'animate-menu-pop-in'
            }`}
          >
            {/* Aksen titik warna-warni kawaii di sudut atas jendela */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-2 hidden items-center gap-1 sm:flex [@media(max-height:520px)]:hidden"
            >
              <span className="h-2.5 w-2.5 rounded-full border-[1.8px] border-slate-950 bg-[#FB7185]" />
              <span className="h-2.5 w-2.5 rounded-full border-[1.8px] border-slate-950 bg-[#FACC15]" />
              <span className="h-2.5 w-2.5 rounded-full border-[1.8px] border-slate-950 bg-[#34D399]" />
            </div>

            {/* Ribbon Simple Kawaii Neobrutalism: "Pilih Mode Game" */}
            <div className="pointer-events-none absolute -top-4 left-1/2 z-10 flex -translate-x-1/2 items-center sm:-top-[18px] [@media(max-height:520px)]:-top-3.5">
              {/* Ekor pita kiri */}
              <svg
                aria-hidden="true"
                viewBox="0 0 18 26"
                className="-mr-1.5 h-6 w-4 shrink-0 overflow-visible sm:h-7 sm:w-[18px] [@media(max-height:520px)]:h-5 [@media(max-height:520px)]:w-3.5"
              >
                <path
                  d="M17 3 L2 3 L7 13 L2 23 L17 23 Z"
                  fill="#0F172A"
                  transform="translate(2, 2.5)"
                />
                <path
                  d="M17 3 L2 3 L7 13 L2 23 L17 23 Z"
                  fill="#FACC15"
                  stroke="#0F172A"
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                />
              </svg>

              {/* Badan utama ribbon */}
              <div className="relative z-10 flex items-center gap-1.5 rounded-xl border-[2.5px] border-slate-950 bg-[#FF8FAB] px-3.5 py-0.5 shadow-[2px_3px_0_#0F172A] sm:px-5 sm:py-1 [@media(max-height:520px)]:px-3 [@media(max-height:520px)]:py-0">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5"
                >
                  <polygon
                    points="8,1 10,6 15,8 10,10 8,15 6,10 1,8 6,6"
                    fill="#FEF08A"
                    stroke="#0F172A"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="font-display text-xs font-bold tracking-wide whitespace-nowrap text-slate-950 sm:text-sm [@media(max-height:520px)]:text-[11px]">
                  Pilih Mode Game
                </span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5"
                >
                  <polygon
                    points="8,1 10,6 15,8 10,10 8,15 6,10 1,8 6,6"
                    fill="#7DD3FC"
                    stroke="#0F172A"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              {/* Ekor pita kanan */}
              <svg
                aria-hidden="true"
                viewBox="0 0 18 26"
                className="-ml-1.5 h-6 w-4 shrink-0 overflow-visible sm:h-7 sm:w-[18px] [@media(max-height:520px)]:h-5 [@media(max-height:520px)]:w-3.5"
              >
                <path
                  d="M1 3 L16 3 L11 13 L16 23 L1 23 Z"
                  fill="#0F172A"
                  transform="translate(2, 2.5)"
                />
                <path
                  d="M1 3 L16 3 L11 13 L16 23 L1 23 Z"
                  fill="#FACC15"
                  stroke="#0F172A"
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* 3 Tombol Mode Colorful Kawaii Neobrutalism */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 [@media(max-height:520px)]:gap-2">
              {MODE_CARDS.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  data-start={card.id === 'striker' ? 'true' : undefined}
                  data-mode={card.id}
                  onClick={() => setPendingMode(card.id)}
                  className={`group flex flex-col items-center justify-center rounded-xl border-[2.5px] border-slate-950 px-1.5 py-2 text-center shadow-[3px_4px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0_#0F172A] sm:flex-row sm:justify-start sm:gap-2.5 sm:rounded-2xl sm:px-3 sm:py-2.5 sm:text-left [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:justify-start [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1.5 ${card.surfaceClass}`}
                >
                  <span
                    className={`mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-slate-950 shadow-[2px_2px_0_#0F172A] sm:mb-0 sm:h-9 sm:w-9 [@media(max-height:520px)]:mb-0 [@media(max-height:520px)]:h-7 [@media(max-height:520px)]:w-7 ${card.iconBgClass}`}
                  >
                    <ModeKawaiiIcon mode={card.id} />
                  </span>
                  <span className="min-w-0">
                    <span className="font-display block text-[11px] leading-tight font-bold text-slate-950 sm:text-sm [@media(max-height:520px)]:text-xs">
                      {card.title}
                    </span>
                    <span
                      className={`mt-0.5 block text-[10px] leading-tight font-bold sm:text-[11px] [@media(max-height:520px)]:hidden ${card.accentTextClass}`}
                    >
                      {card.subtitle}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Bilah Bawah Nempel Tepi Bawah Layar Bergaya Grafis Kartun Game */}
        <footer
          data-testid="title-bottom-bar"
          className={`flex w-full flex-col items-center justify-center gap-0.5 border-t-[3px] border-slate-900 bg-[#FFFDF7] px-3 py-1.5 text-center shadow-[0_-3px_0_rgba(15,23,42,0.08)] sm:flex-row sm:justify-between sm:px-6 sm:py-1.5 [@media(max-height:520px)]:py-1 ${
            isClosingScreen ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          <p className="text-[10px] font-bold leading-tight text-slate-700 sm:text-xs [@media(max-height:520px)]:hidden">
            <span className="sm:hidden">Tarik bola untuk menendang · Geser/Jurus kiper</span>
            <span className="hidden sm:inline">
              Tarik bola untuk menendang · Geser gawang / Panah / E·D·F·R·C·Z untuk kiper
            </span>
          </p>
          <div
            data-testid="copyright-credit"
            className="flex flex-wrap items-center justify-center gap-x-1.5 text-[10px] font-semibold leading-tight text-slate-800 sm:text-xs"
          >
            <span>
              Copyright by <span className="font-bold text-slate-950">Adnan Jogja</span>
            </span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <a
              href="https://instagram.com/adnanjogja"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram @adnanjogja"
              className="font-bold text-[#C2410C] underline-offset-2 hover:underline"
            >
              Instagram
            </a>
            <span className="font-bold text-slate-600">&</span>
            <a
              href="https://www.threads.com/@adnanjogja"
              target="_blank"
              rel="noreferrer"
              aria-label="Threads @adnanjogja"
              className="font-bold text-[#C2410C] underline-offset-2 hover:underline"
            >
              Threads
            </a>
          </div>
        </footer>
      </div>

      {/* Jendela Pop-Up Pilihan Tingkat Kesulitan (Muncul Setelah Memilih Mode & Sebelum Game Mulai) */}
      {difficultyPresence.mounted && visiblePendingMode && (
        <div
          data-testid="difficulty-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="difficulty-modal-title"
          className={`fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 p-4 ${
            difficultyPresence.exiting
              ? 'pointer-events-none animate-backdrop-out'
              : 'pointer-events-auto animate-backdrop-in'
          }`}
        >
          <div
            className={`relative w-full max-w-sm rounded-3xl border-[3px] border-slate-900 bg-[#FFFDF7] p-5 shadow-[0_8px_0_#0F172A] ${
              difficultyPresence.exiting ? 'animate-menu-pop-out' : 'animate-menu-pop-in'
            }`}
          >
            <button
              type="button"
              onClick={() => setPendingMode(null)}
              aria-label="Tutup pilihan level"
              className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-900 bg-white text-slate-900 shadow-[0_2px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <X className="h-4 w-4" />
            </button>

            <p className="mb-1 text-center text-xs font-bold text-sky-700">
              Mode: {getModeLabel(visiblePendingMode)}
            </p>
            <h2
              id="difficulty-modal-title"
              className="font-display mb-1 text-center text-2xl font-bold text-slate-950"
            >
              Pilih Tingkat Kesulitan
            </h2>
            <p className="mb-4 text-center text-xs font-medium text-slate-600">
              Pilih level tantangan sebelum pertandingan dimulai.
            </p>

            <div className="flex flex-col gap-2.5">
              {DIFFICULTIES.map((d) => {
                const isDefault = difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    data-difficulty={d.id}
                    onClick={() => onStartMode(visiblePendingMode, d.id)}
                    className={`flex items-center justify-between gap-3 rounded-2xl border-[2.5px] border-slate-900 px-3.5 py-2.5 text-left shadow-[0_4px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 ${d.cardClass}`}
                  >
                    <span className="min-w-0">
                      <span className="font-display flex items-center gap-2 text-base font-bold">
                        <span>{d.label}</span>
                        {isDefault && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${d.badgeClass}`}
                          >
                            Standar
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-[11px] font-semibold opacity-85">
                        {d.desc}
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 stroke-[2.75]" />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setPendingMode(null)}
              className="mt-4 h-10 w-full rounded-xl border-2 border-slate-900 bg-slate-100 text-xs font-bold text-slate-800 shadow-[0_3px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
            >
              Ganti Mode Permainan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
