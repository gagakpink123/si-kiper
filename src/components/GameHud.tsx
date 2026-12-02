import {
  Check,
  Maximize2,
  Minimize2,
  Pause,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { CalloutHeadSide, CalloutPlacement } from '../game/calloutAnchor';
import { getDifficultyLabel, getModeLabel } from '../game/rules';
import type { CalloutType, MatchState, RoundMark } from '../game/types';
import { DEFAULT_CALLOUT_BOUNCE, DEFAULT_MENU_BOUNCE } from '../utils/bouncyPresence';
import { useBouncyPresence, useRetainedValue } from '../utils/useBouncyPresence';
import { CopyrightBadge } from './CopyrightBadge';
import { RetroKeeperControls } from './RetroKeeperControls';

interface GameHudProps {
  match: MatchState;
  callout: CalloutType | null;
  calloutSide: CalloutHeadSide;
  aiCountdownLabel: string | null;
  muted: boolean;
  isFullscreen: boolean;
  sfxVolume: number;
  ambienceVolume: number;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onChangeSfxVolume: (v: number) => void;
  onChangeAmbienceVolume: (v: number) => void;
  onPause: () => void;
  onVirtualKeyChange: (code: string, pressed: boolean) => void;
  isCutawayActive?: boolean;
}

function RoundDot({ mark, label }: { mark: RoundMark; label: string }) {
  if (mark === 'goal') {
    return (
      <span
        title={`${label}: Gol`}
        aria-label={`${label}: Gol`}
        className="flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-emerald-700 bg-emerald-500 text-white sm:h-4 sm:w-4 [@media(max-height:520px)]:h-3 [@media(max-height:520px)]:w-3"
      >
        <Check className="h-2 w-2 stroke-[3] sm:h-2.5 sm:w-2.5" />
      </span>
    );
  }
  if (mark === 'saved' || mark === 'missed') {
    return (
      <span
        title={`${label}: Gagal / Tertangkap`}
        aria-label={`${label}: Gagal`}
        className="flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-rose-700 bg-rose-500 text-white sm:h-4 sm:w-4 [@media(max-height:520px)]:h-3 [@media(max-height:520px)]:w-3"
      >
        <X className="h-2 w-2 stroke-[3] sm:h-2.5 sm:w-2.5" />
      </span>
    );
  }
  return (
    <span
      title={`${label}: Belum`}
      aria-label={`${label}: Menunggu`}
      className="h-3 w-3 rounded-full border-2 border-slate-300 bg-slate-100 sm:h-3.5 sm:w-3.5 [@media(max-height:520px)]:h-2.5 [@media(max-height:520px)]:w-2.5"
    />
  );
}

function getCalloutStyle(callout: CalloutType): {
  bg: string;
  text: string;
  bgHex: string;
  shineClass: string;
} {
  switch (callout) {
    case 'GOL!':
      return {
        bg: 'bg-[#22C55E]',
        text: 'text-white drop-shadow-[0_1.5px_0_rgba(15,23,42,0.55)]',
        bgHex: '#22C55E',
        shineClass: 'bg-white/30',
      };
    case 'TERTANGKAP!':
    case 'DITEPIS!':
      return {
        bg: 'bg-[#FACC15]',
        text: 'text-slate-950',
        bgHex: '#FACC15',
        shineClass: 'bg-white/45',
      };
    case 'TIANG!':
    case 'MELESET!':
      return {
        bg: 'bg-[#FB7185]',
        text: 'text-white drop-shadow-[0_1.5px_0_rgba(15,23,42,0.5)]',
        bgHex: '#FB7185',
        shineClass: 'bg-white/30',
      };
    case 'GILIRANMU!':
    default:
      return {
        bg: 'bg-[#38BDF8]',
        text: 'text-slate-950',
        bgHex: '#38BDF8',
        shineClass: 'bg-white/45',
      };
  }
}

export function GameHud({
  match,
  callout,
  calloutSide,
  aiCountdownLabel,
  muted,
  isFullscreen,
  sfxVolume,
  ambienceVolume,
  onToggleMute,
  onToggleFullscreen,
  onChangeSfxVolume,
  onChangeAmbienceVolume,
  onPause,
  onVirtualKeyChange,
  isCutawayActive = false,
}: GameHudProps) {
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const audioMenuPresence = useBouncyPresence(audioMenuOpen, DEFAULT_MENU_BOUNCE);

  const showPlayerRow = match.mode !== 'keeper';
  const showAiRow = match.mode !== 'striker';

  // GILIRANMU! tetap tampil di tengah layar selama giliran menendang; notifikasi lain bergantian di kanan/kiri atas kepala kiper
  const targetCallout: CalloutType | null = isCutawayActive
    ? null
    : (callout ??
      (match.screen === 'playing' &&
      match.turnRole === 'player_kick' &&
      (match.phase === 'ready' || match.phase === 'aiming')
        ? 'GILIRANMU!'
        : null));

  const targetPlacement: CalloutPlacement | null =
    targetCallout === null
      ? null
      : targetCallout === 'GILIRANMU!'
        ? 'center'
        : calloutSide;

  const calloutPresence = useBouncyPresence(targetCallout !== null, DEFAULT_CALLOUT_BOUNCE);
  const visibleCallout = useRetainedValue(targetCallout, calloutPresence.mounted);
  const visiblePlacement = useRetainedValue(targetPlacement, calloutPresence.mounted);

  return (
    <div
      data-testid="game-hud"
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4 [@media(max-height:520px)]:p-2"
    >
      {/* Baris Atas: Papan Skor Ringkas (+ Callout Kiri-Atas pada Landscape) + Tombol Utilitas */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-2">
        <div className="hidden w-40 sm:portrait:block [@media(max-height:520px)]:hidden" />

        {/* Kolom Skor (+ Balon Notifikasi tepat di bawahnya saat mode Landscape agar tidak menutupi kiper di atas mistar) */}
        <div className="relative flex min-w-0 shrink flex-col items-center landscape:items-start">
          {/* Papan Skor Utama (ultra-ringkas pada mobile landscape agar gawang tetap lega) */}
          <div
            data-testid="scoreboard"
            className="pointer-events-auto flex min-w-0 shrink flex-col items-center gap-1 rounded-2xl border-2 border-slate-900 bg-white/95 px-2.5 py-1.5 shadow-[0_3px_0_#0F172A] sm:px-4 sm:py-2 [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:gap-3 [@media(max-height:520px)]:rounded-xl [@media(max-height:520px)]:px-3 [@media(max-height:520px)]:py-1"
          >
          <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-0.5 text-center text-[10px] leading-tight font-bold text-slate-600 sm:flex-nowrap sm:gap-1.5 sm:text-xs sm:whitespace-nowrap">
            <span>{getModeLabel(match.mode)}</span>
            <span aria-hidden="true">·</span>
            <span>{getDifficultyLabel(match.difficulty)}</span>
            <span aria-hidden="true">·</span>
            <span>
              {match.suddenDeath
                ? `SD #${match.round}`
                : `R${match.round}/${match.maxRegularRounds}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {showPlayerRow && (
              <div className="flex items-center gap-1 sm:gap-1.5">
                <span className="text-[10px] font-bold text-slate-700 sm:text-[11px]">KAMU</span>
                <span
                  data-testid="player-score"
                  className="font-mono-tabular text-lg font-bold leading-none text-emerald-600 sm:text-2xl [@media(max-height:520px)]:text-lg"
                >
                  {match.playerScore}
                </span>
              </div>
            )}

            {showPlayerRow && showAiRow && (
              <span className="text-xs font-bold text-slate-400">-</span>
            )}

            {showAiRow && (
              <div className="flex items-center gap-1 sm:gap-1.5">
                <span
                  data-testid="ai-score"
                  className="font-mono-tabular text-lg font-bold leading-none text-rose-500 sm:text-2xl [@media(max-height:520px)]:text-lg"
                >
                  {match.aiScore}
                </span>
                <span className="text-[10px] font-bold text-slate-700 sm:text-[11px]">
                  {match.mode === 'keeper' ? 'GOL AI' : 'AI'}
                </span>
              </div>
            )}

            {match.mode === 'keeper' && (
              <div className="ml-0.5 flex items-center gap-1 border-l border-slate-200 pl-2 sm:ml-1 sm:gap-1.5 sm:pl-2.5">
                <span className="text-[10px] font-bold text-slate-600 sm:text-[11px]">TEPISAN</span>
                <span
                  data-testid="player-saves"
                  className="font-mono-tabular text-lg font-bold leading-none text-amber-600 sm:text-2xl [@media(max-height:520px)]:text-lg"
                >
                  {match.stats.playerSaves}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center gap-1 [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:gap-2">
            {showPlayerRow && (
              <div
                className="flex items-center gap-0.5 sm:gap-1"
                aria-label="Riwayat tendangan pemain"
              >
                {match.playerMarks.map((m, idx) => (
                  <RoundDot key={`p-${idx}`} mark={m} label={`Tendangan Pemain ${idx + 1}`} />
                ))}
              </div>
            )}
            {showAiRow && (
              <div className="flex items-center gap-0.5 sm:gap-1" aria-label="Riwayat tendangan AI">
                {match.aiMarks.map((m, idx) => (
                  <RoundDot key={`a-${idx}`} mark={m} label={`Tendangan AI ${idx + 1}`} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Balon Dialog Notifikasi: GILIRANMU! di atas-tengah proporsional; notifikasi hasil bergantian kanan/kiri atas kepala kiper */}
        {calloutPresence.mounted &&
          visibleCallout &&
          visiblePlacement &&
          (() => {
            const style = getCalloutStyle(visibleCallout);
            const isCentered = visiblePlacement === 'center';
            const isRightOfHead = visiblePlacement === 'right';
            const isLeftOfHead = visiblePlacement === 'left';

            const anchorClass = isCentered
              ? 'pointer-events-none fixed left-1/2 top-[36%] z-20 -translate-x-1/2 -translate-y-1/2 landscape:top-[20%] [@media(max-height:520px)]:top-[18.5%]'
              : isRightOfHead
                ? 'pointer-events-none fixed z-20 -translate-y-full left-[clamp(12px,calc(var(--keeper-head-x,50vw)+clamp(22px,3.2vw,40px)),calc(100vw-206px))] top-[clamp(146px,calc(var(--keeper-head-y,44vh)-clamp(14px,2.2vh,26px)),calc(100vh-84px))] [@media(max-height:520px)]:left-[clamp(12px,calc(var(--keeper-head-x,50vw)+22px),calc(100vw-168px))] [@media(max-height:520px)]:top-[clamp(90px,calc(var(--keeper-head-y,44vh)-14px),calc(100vh-36px))]'
                : 'pointer-events-none fixed z-20 -translate-y-full right-[clamp(12px,calc(100vw-var(--keeper-head-x,50vw)+clamp(22px,3.2vw,40px)),calc(100vw-206px))] top-[clamp(146px,calc(var(--keeper-head-y,44vh)-clamp(14px,2.2vh,26px)),calc(100vh-84px))] [@media(max-height:520px)]:right-[clamp(12px,calc(100vw-var(--keeper-head-x,50vw)+22px),calc(100vw-168px))] [@media(max-height:520px)]:top-[clamp(90px,calc(var(--keeper-head-y,44vh)-14px),calc(100vh-36px))]';

            const cornerClass = isCentered
              ? 'rounded-[22px] sm:rounded-[26px] origin-center'
              : isRightOfHead
                ? 'rounded-[20px] rounded-bl-[6px] sm:rounded-[22px] sm:rounded-bl-[6px] origin-bottom-left'
                : 'rounded-[20px] rounded-br-[6px] sm:rounded-[22px] sm:rounded-br-[6px] origin-bottom-right';

            const animClass = calloutPresence.exiting
              ? 'animate-callout-pop-out'
              : 'animate-callout-pop-in';

            return (
              <div
                data-testid="callout-anchor"
                data-callout-side={visiblePlacement}
                className={anchorClass}
              >
                <div
                  key={`${visibleCallout}-${visiblePlacement}`}
                  data-testid="callout-banner"
                  className={`relative flex max-w-[calc(100vw-24px)] items-center justify-center border-[3px] border-slate-950 px-3.5 py-1 shadow-[4px_5px_0_#0F172A] sm:px-5 sm:py-1.5 [@media(max-height:520px)]:px-3 [@media(max-height:520px)]:py-0.5 ${cornerClass} ${animClass} ${style.bg}`}
                >
                  {/* Kilau atas gaya komik kawaii */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute left-3 right-3 top-1 h-1 rounded-full sm:h-1.5 [@media(max-height:520px)]:h-1 ${style.shineClass}`}
                  />

                  <span
                    className={`font-display relative z-10 text-base font-bold tracking-wide whitespace-nowrap sm:text-xl [@media(max-height:520px)]:text-sm ${style.text}`}
                  >
                    {visibleCallout}
                  </span>

                  {/* Ekor dialog bawah-tengah (khusus GILIRANMU!) */}
                  {isCentered && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 36 18"
                      data-testid="callout-tail-center"
                      className="pointer-events-none absolute -bottom-[13px] left-1/2 h-[16px] w-[32px] -translate-x-1/2 overflow-visible [@media(max-height:520px)]:-bottom-[10px] [@media(max-height:520px)]:h-[13px] [@media(max-height:520px)]:w-[26px]"
                    >
                      <path
                        d="M8 2 Q12 10 18 16 Q24 10 28 2 Z"
                        fill="#0F172A"
                        transform="translate(3, 3.5)"
                      />
                      <path d="M5 0.5 L31 0.5 L18 15 Z" fill={style.bgHex} />
                      <path
                        d="M6.5 2.5 Q12.5 10 18 15 Q23.5 10 29.5 2.5"
                        fill="none"
                        stroke="#0F172A"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}

                  {/* Ekor dialog kiri-bawah saat balon di kanan-atas kepala kiper */}
                  {isRightOfHead && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 28 16"
                      data-testid="callout-tail-left"
                      className="pointer-events-none absolute -bottom-[12px] left-3 h-[14px] w-[24px] overflow-visible [@media(max-height:520px)]:-bottom-[10px] [@media(max-height:520px)]:left-2.5 [@media(max-height:520px)]:h-[12px] [@media(max-height:520px)]:w-[20px]"
                    >
                      <path
                        d="M23 2 Q13 9 4 14.5 Q6 7 6 2 Z"
                        fill="#0F172A"
                        transform="translate(2, 2.8)"
                      />
                      <path d="M24 0.5 L5.5 0.5 L4 14 Z" fill={style.bgHex} />
                      <path
                        d="M22.5 2.2 Q13.5 9.5 4.2 14.2 Q6 7.5 6.2 2.2"
                        fill="none"
                        stroke="#0F172A"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}

                  {/* Ekor dialog kanan-bawah saat balon di kiri-atas kepala kiper */}
                  {isLeftOfHead && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 28 16"
                      data-testid="callout-tail-right"
                      className="pointer-events-none absolute -bottom-[12px] right-3 h-[14px] w-[24px] overflow-visible [@media(max-height:520px)]:-bottom-[10px] [@media(max-height:520px)]:right-2.5 [@media(max-height:520px)]:h-[12px] [@media(max-height:520px)]:w-[20px]"
                    >
                      <path
                        d="M5 2 Q15 9 24 14.5 Q22 7 22 2 Z"
                        fill="#0F172A"
                        transform="translate(2, 2.8)"
                      />
                      <path d="M4 0.5 L22.5 0.5 L24 14 Z" fill={style.bgHex} />
                      <path
                        d="M5.5 2.2 Q14.5 9.5 23.8 14.2 Q22 7.5 21.8 2.2"
                        fill="none"
                        stroke="#0F172A"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Tombol Fullscreen, Audio & Pause di Kanan Atas */}
        <div className="pointer-events-auto relative flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            data-testid="fullscreen-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFullscreen();
            }}
            aria-label={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
            aria-pressed={isFullscreen}
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-900 bg-white text-slate-800 shadow-[0_3px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 sm:h-10 sm:w-10"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4 text-sky-600" />
            ) : (
              <Maximize2 className="h-4 w-4 text-slate-800" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Nyalakan Suara' : 'Bisukan Suara'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-900 bg-white text-slate-800 shadow-[0_3px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 sm:h-10 sm:w-10"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-500" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-600" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setAudioMenuOpen((v) => !v)}
            aria-label="Pengaturan Volume"
            aria-expanded={audioMenuOpen}
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-900 bg-white text-slate-800 shadow-[0_3px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 sm:h-10 sm:w-10"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Jeda Permainan"
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-900 bg-amber-300 text-slate-900 shadow-[0_3px_0_#0F172A] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 sm:h-10 sm:w-10"
          >
            <Pause className="h-4 w-4" />
          </button>

          {audioMenuPresence.mounted && (
            <div
              data-testid="hud-audio-menu"
              className={`absolute right-0 top-10 z-30 w-72 origin-top-right rounded-2xl border-2 border-slate-900 bg-white p-3.5 shadow-xl sm:top-11 sm:w-80 ${
                audioMenuPresence.exiting
                  ? 'pointer-events-none animate-menu-pop-out'
                  : 'animate-menu-pop-in'
              }`}
            >
              <p className="mb-2.5 text-xs font-bold text-slate-600">Volume Audio Stereo</p>
              <label className="mb-2.5 block">
                <span className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                  <span>SFX & Teriakan</span>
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

              <div className="mt-2.5 border-t border-slate-200 pt-2 text-center">
                <CopyrightBadge compact className="scale-90" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Slot kosong agar struktur flex-col justify-between menjaga baris kontrol tetap di bawah */}

      {/* Sudut Langit Kanan Atas: Notifikasi "Bersiap!" lalu Hitung Mundur "3-2-1" untuk Kiper */}
      {!targetCallout &&
        aiCountdownLabel &&
        match.turnRole === 'ai_kick' &&
        (match.phase === 'ready' || match.phase === 'aiming') && (
          <div
            data-testid="ai-countdown"
            className="fixed right-3 top-14 z-20 rounded-xl border-2 border-slate-900 bg-rose-500 px-3.5 py-1.5 shadow-[0_3px_0_#0F172A] sm:right-5 sm:top-16 [@media(max-height:520px)]:right-2.5 [@media(max-height:520px)]:top-12"
          >
            {aiCountdownLabel === 'Bersiap!' ? (
              <span className="font-display text-sm font-bold whitespace-nowrap text-white sm:text-base">
                Bersiap!
              </span>
            ) : (
              <span className="flex items-center gap-1.5 whitespace-nowrap text-white">
                <span className="text-[11px] font-bold opacity-95 sm:text-xs">Bersiap!</span>
                <span className="font-display inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white text-sm font-bold text-rose-600 sm:h-7 sm:w-7 sm:text-base">
                  {aiCountdownLabel}
                </span>
              </span>
            )}
          </div>
        )}

      {/* Baris Bawah: Petunjuk Aksi & Kontrol Joystick Retro Penjaga Gawang (disembunyikan saat cutaway sinematik pawai) */}
      {!isCutawayActive && (
        <div className="flex flex-col items-center gap-1">
          {match.turnRole === 'ai_kick' && (
            <RetroKeeperControls onVirtualKeyChange={onVirtualKeyChange} />
          )}

          <p
            className={`rounded-lg border-2 border-slate-900 bg-white/95 px-3 py-0.5 text-center text-[11px] font-bold text-slate-800 shadow-[0_2px_0_#0F172A] sm:text-xs ${
              match.turnRole === 'ai_kick'
                ? 'hidden lg:inline-block [@media(max-height:520px)]:hidden'
                : match.phase === 'ready' || match.phase === 'aiming'
                  ? 'sm:self-start [@media(max-height:520px)]:self-start'
                  : 'hidden'
            }`}
          >
            {match.turnRole === 'player_kick' ? (
              'Tarik dari bola ke gawang untuk membidik & menendang'
            ) : (
              <span>
                Joystick Kiri / Panah · Tombol Kanan / E·D·R·Z·C·F · atau geser langsung di gawang
              </span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
