import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/GameModals';
import {
  KawaiiStadiumBackdrop,
  type ParallaxCameraOffset,
} from './components/KawaiiStadiumBackdrop';
import { PenaltyCanvas } from './components/PenaltyCanvas';
import { Preloader } from './components/Preloader';
import { TitleScreen } from './components/TitleScreen';
import { penaltyAudio } from './game/penaltyAudio';
import { type CalloutHeadSide, nextCalloutHeadSide } from './game/calloutAnchor';
import { advanceToNextTurn, createInitialMatchState, resolveKickOutcome } from './game/rules';
import type {
  CalloutType,
  DifficultyLevel,
  GameMode,
  KickOutcome,
  MatchState,
} from './game/types';
import { detectSoftwareWebGL } from './stage/softwareWebgl';

function getInitialMatchState(): MatchState {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const modeParam = params.get('mode');
    const diffParam = params.get('difficulty');
    const mode: GameMode =
      modeParam === 'keeper' || modeParam === 'duel' || modeParam === 'striker'
        ? modeParam
        : 'striker';
    const difficulty: DifficultyLevel =
      diffParam === 'easy' || diffParam === 'hard' || diffParam === 'medium'
        ? diffParam
        : 'medium';
    return createInitialMatchState(mode, autostart, difficulty);
  }
  return createInitialMatchState('striker', false, 'medium');
}

function outcomeToCallout(outcome: KickOutcome): CalloutType {
  switch (outcome) {
    case 'goal':
      return 'GOL!';
    case 'caught':
      return 'TERTANGKAP!';
    case 'saved':
      return 'DITEPIS!';
    case 'post':
      return 'TIANG!';
    case 'missed':
    default:
      return 'MELESET!';
  }
}

export default function App() {
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const [match, setMatch] = useState<MatchState>(getInitialMatchState);
  const [callout, setCallout] = useState<CalloutType | null>(null);
  const [calloutSide, setCalloutSide] = useState<CalloutHeadSide>('right');
  const [aiCountdownLabel, setAiCountdownLabel] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sfxVolume, setSfxVolume] = useState(0.85);
  const [ambienceVolume, setAmbienceVolume] = useState(0.38);
  const [activeVirtualKeys, setActiveVirtualKeys] = useState<string[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isCutawayActive, setIsCutawayActive] = useState(false);

  const parallaxOffsetRef = useRef<ParallaxCameraOffset>({
    x: 0,
    y: 0,
    zoom: 0,
    celebratingUntilMs: 0,
  });

  const lastCalloutSideRef = useRef<CalloutHeadSide | null>(null);
  const turnTimeoutRef = useRef<number | null>(null);
  const calloutTimeoutRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (turnTimeoutRef.current !== null) {
      window.clearTimeout(turnTimeoutRef.current);
      turnTimeoutRef.current = null;
    }
    if (calloutTimeoutRef.current !== null) {
      window.clearTimeout(calloutTimeoutRef.current);
      calloutTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  useEffect(() => {
    document.body.dataset.state = match.screen;
  }, [match.screen]);

  useEffect(() => {
    const unlock = () => {
      penaltyAudio.unlockAndPreload();
      if (penaltyAudio.isRunning()) {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('touchstart', unlock);
        window.removeEventListener('click', unlock);
        window.removeEventListener('keydown', unlock);
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('click', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('click', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (isLoaded && (match.screen === 'title' || match.screen === 'playing')) {
      penaltyAudio.startAmbience();
    } else {
      penaltyAudio.stopAmbience();
    }
  }, [isLoaded, match.screen]);

  useEffect(() => {
    const syncFullscreen = () => {
      const fsEl =
        document.fullscreenElement ??
        (document as unknown as { webkitFullscreenElement?: Element | null })
          .webkitFullscreenElement;
      setIsFullscreen(Boolean(fsEl));
    };
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      const doc = document as unknown as {
        fullscreenElement?: Element | null;
        webkitFullscreenElement?: Element | null;
        exitFullscreen?: () => Promise<void>;
        webkitExitFullscreen?: () => Promise<void>;
      };
      const rootEl = document.documentElement as unknown as {
        requestFullscreen?: () => Promise<void>;
        webkitRequestFullscreen?: () => Promise<void>;
      };
      const active = Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
      if (!active) {
        if (rootEl.requestFullscreen) {
          await rootEl.requestFullscreen();
        } else if (rootEl.webkitRequestFullscreen) {
          await rootEl.webkitRequestFullscreen();
        }
      } else {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      }
    } catch {
      // Abaikan jika browser memblokir fullscreen di dalam iframe terlarang
    }
  }, []);

  const startNewMatch = useCallback(
    (mode: GameMode, overrideDifficulty?: DifficultyLevel) => {
      clearTimers();
      penaltyAudio.unlockAndPreload();
      penaltyAudio.setSoundHoregCloseup(false);
      setIsCutawayActive(false);
      setActiveVirtualKeys([]);
      setCallout(null);
      setAiCountdownLabel(null);
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setMatch((prev) =>
        createInitialMatchState(mode, true, overrideDifficulty ?? prev.difficulty)
      );
    },
    [clearTimers]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        setMuted((prev) => {
          const next = !prev;
          penaltyAudio.setMuted(next);
          return next;
        });
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (match.screen === 'playing') {
          e.preventDefault();
          setMatch((prev) => ({ ...prev, screen: 'paused' }));
        } else if (match.screen === 'paused') {
          e.preventDefault();
          setMatch((prev) => ({ ...prev, screen: 'playing' }));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [match.screen]);

  const handleToggleMute = useCallback(() => {
    penaltyAudio.unlockAndPreload();
    setMuted((prev) => {
      const next = !prev;
      penaltyAudio.setMuted(next);
      return next;
    });
  }, []);

  const handleChangeSfxVolume = useCallback((v: number) => {
    setSfxVolume(v);
    penaltyAudio.setSfxVolume(v);
  }, []);

  const handleChangeAmbienceVolume = useCallback((v: number) => {
    penaltyAudio.unlockAndPreload();
    setAmbienceVolume(v);
    penaltyAudio.setAmbienceVolume(v);
  }, []);

  const handleStartAiming = useCallback(() => {
    setMatch((prev) =>
      prev.screen === 'playing' && prev.phase === 'ready'
        ? { ...prev, phase: 'aiming' }
        : prev
    );
  }, []);

  const handleLaunchKick = useCallback(() => {
    setAiCountdownLabel(null);
    setMatch((prev) =>
      prev.screen === 'playing' ? { ...prev, phase: 'flight' } : prev
    );
  }, []);

  const handleOutcome = useCallback(
    (outcome: KickOutcome) => {
      clearTimers();
      setIsCutawayActive(false);
      setAiCountdownLabel(null);
      const nextSide = nextCalloutHeadSide(lastCalloutSideRef.current);
      lastCalloutSideRef.current = nextSide;
      setCalloutSide(nextSide);
      setCallout(outcomeToCallout(outcome));

      setMatch((prev) => resolveKickOutcome(prev, outcome));

      const holdMs =
        outcome === 'goal' || outcome === 'caught' || outcome === 'saved' ? 2950 : 2400;

      calloutTimeoutRef.current = window.setTimeout(() => {
        setCallout(null);
        calloutTimeoutRef.current = null;
      }, Math.max(400, holdMs - 240));

      turnTimeoutRef.current = window.setTimeout(() => {
        setIsCutawayActive(false);
        setCallout(null);
        penaltyAudio.setSoundHoregCloseup(false);
        setMatch((prev) => advanceToNextTurn(prev));
        turnTimeoutRef.current = null;
      }, holdMs);
    },
    [clearTimers]
  );

  const handleParadeCutaway = useCallback(
    (totalDurationMs: number) => {
      clearTimers();
      setIsCutawayActive(true);
      setCallout(null);
      turnTimeoutRef.current = window.setTimeout(() => {
        setIsCutawayActive(false);
        setCallout(null);
        penaltyAudio.setSoundHoregCloseup(false);
        setMatch((prev) => advanceToNextTurn(prev));
        turnTimeoutRef.current = null;
      }, totalDurationMs + 250);
    },
    [clearTimers]
  );

  const handleVirtualKeyChange = useCallback((code: string, pressed: boolean) => {
    setActiveVirtualKeys((prev) => {
      const exists = prev.includes(code);
      if (pressed && !exists) return [...prev, code];
      if (!pressed && exists) return prev.filter((item) => item !== code);
      return prev;
    });
  }, []);

  const handlePause = useCallback(() => {
    setMatch((prev) =>
      prev.screen === 'playing' ? { ...prev, screen: 'paused' } : prev
    );
  }, []);

  const handleResume = useCallback(() => {
    setMatch((prev) =>
      prev.screen === 'paused' ? { ...prev, screen: 'playing' } : prev
    );
  }, []);

  const handleRestart = useCallback(() => {
    startNewMatch(match.mode, match.difficulty);
  }, [match.mode, match.difficulty, startNewMatch]);

  const handleExitToMenu = useCallback(() => {
    clearTimers();
    setIsCutawayActive(false);
    setCallout(null);
    setAiCountdownLabel(null);
    setActiveVirtualKeys([]);
    penaltyAudio.setSoundHoregCloseup(false);
    penaltyAudio.stopAllSfx();
    setMatch((prev) => createInitialMatchState(prev.mode, false, prev.difficulty));
  }, [clearTimers]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-sky-200 select-none">
      {/* Lapisan 0: Halaman Preloader Polos dengan Logo di Tengah & Progress Bar */}
      {!isLoaded && (
        <Preloader
          onLoaded={() => setIsLoaded(true)}
          autostart={
            typeof window !== 'undefined' &&
            new URLSearchParams(window.location.search).get('autostart') === '1'
          }
        />
      )}

      {/* Lapisan 1: Latar Belakang Parallax 2.5D Dinamis Siang-Sore-Malam-Pagi */}
      <KawaiiStadiumBackdrop
        offsetRef={parallaxOffsetRef}
        isSoftwareGl={isSoftwareGl}
      />

      {/* Lapisan 2: Kanvas 3D Lapangan, Gawang Reaktif, Bola Segi-6 & Kiper Wayang */}
      <PenaltyCanvas
        screen={isLoaded ? match.screen : 'title'}
        phase={match.phase}
        turnRole={match.turnRole}
        round={match.round}
        aiDifficulty={match.aiDifficulty}
        difficulty={match.difficulty}
        lastOutcome={match.lastOutcome}
        isSoftwareGl={isSoftwareGl}
        activeVirtualKeys={activeVirtualKeys}
        parallaxOffsetRef={parallaxOffsetRef}
        onStartAiming={handleStartAiming}
        onLaunchKick={handleLaunchKick}
        onOutcome={handleOutcome}
        onParadeCutaway={handleParadeCutaway}
        onAiCountdownChange={setAiCountdownLabel}
      />

      {/* Lapisan 3: Menu Utama, HUD Pertandingan, & Layar Akhir */}
      <TitleScreen
        open={isLoaded && match.screen === 'title'}
        difficulty={match.difficulty}
        muted={muted}
        isFullscreen={isFullscreen}
        sfxVolume={sfxVolume}
        ambienceVolume={ambienceVolume}
        onStartMode={(mode, chosenDifficulty) => startNewMatch(mode, chosenDifficulty)}
        onToggleMute={handleToggleMute}
        onToggleFullscreen={handleToggleFullscreen}
        onChangeSfxVolume={handleChangeSfxVolume}
        onChangeAmbienceVolume={handleChangeAmbienceVolume}
      />

      {isLoaded && (match.screen === 'playing' || match.screen === 'paused') && (
        <GameHud
          match={match}
          callout={callout}
          calloutSide={calloutSide}
          aiCountdownLabel={aiCountdownLabel}
          muted={muted}
          isFullscreen={isFullscreen}
          sfxVolume={sfxVolume}
          ambienceVolume={ambienceVolume}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onChangeSfxVolume={handleChangeSfxVolume}
          onChangeAmbienceVolume={handleChangeAmbienceVolume}
          onPause={handlePause}
          onVirtualKeyChange={handleVirtualKeyChange}
          isCutawayActive={isCutawayActive}
        />
      )}

      <PauseModal
        open={match.screen === 'paused'}
        onResume={handleResume}
        onRestart={handleRestart}
        onExitToMenu={handleExitToMenu}
      />

      <GameOverModal
        open={match.screen === 'gameover'}
        match={match}
        onPlayAgain={handleRestart}
        onExitToMenu={handleExitToMenu}
      />
    </main>
  );
}
