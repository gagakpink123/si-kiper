import type {
  DifficultyLevel,
  GameMode,
  KickOutcome,
  MatchState,
  RoundMark,
  TurnRole,
} from './types';

export const REGULAR_ROUNDS = 10;

export function getDifficultyLabel(difficulty: DifficultyLevel): string {
  if (difficulty === 'easy') return 'Mudah';
  if (difficulty === 'hard') return 'Sulit';
  return 'Sedang';
}

export function getEffectiveAiLevel(
  difficulty: DifficultyLevel,
  roundDifficulty: number
): number {
  const baseOffset = difficulty === 'easy' ? -0.9 : difficulty === 'hard' ? 1.35 : 0.15;
  return Math.max(1, Math.min(6.5, roundDifficulty + baseOffset));
}

export function createInitialMatchState(
  mode: GameMode,
  startImmediately = false,
  difficulty: DifficultyLevel = 'medium'
): MatchState {
  const initialMarks: RoundMark[] = Array(REGULAR_ROUNDS).fill('pending');
  const firstTurn: TurnRole = mode === 'keeper' ? 'ai_kick' : 'player_kick';

  return {
    mode,
    difficulty,
    screen: startImmediately ? 'playing' : 'title',
    phase: 'ready',
    round: 1,
    maxRegularRounds: REGULAR_ROUNDS,
    suddenDeath: false,
    turnRole: firstTurn,
    playerMarks: [...initialMarks],
    aiMarks: [...initialMarks],
    playerScore: 0,
    aiScore: 0,
    stats: {
      playerGoals: 0,
      aiGoals: 0,
      playerSaves: 0,
      aiSaves: 0,
      playerMisses: 0,
      aiMisses: 0,
      totalKicksTaken: 0,
    },
    lastOutcome: null,
    winner: null,
    aiDifficulty: 1,
  };
}

function outcomeToMark(outcome: KickOutcome): RoundMark {
  if (outcome === 'goal') return 'goal';
  if (outcome === 'caught' || outcome === 'saved') return 'saved';
  return 'missed';
}

function countCompleted(marks: RoundMark[]): number {
  let c = 0;
  for (const m of marks) {
    if (m !== 'pending') c++;
  }
  return c;
}

export function resolveKickOutcome(
  state: MatchState,
  outcome: KickOutcome
): MatchState {
  const nextPlayerMarks = [...state.playerMarks];
  const nextAiMarks = [...state.aiMarks];
  const nextStats = { ...state.stats, totalKicksTaken: state.stats.totalKicksTaken + 1 };

  let playerScore = state.playerScore;
  let aiScore = state.aiScore;
  const mark = outcomeToMark(outcome);
  const idx = state.round - 1;

  if (state.turnRole === 'player_kick') {
    while (nextPlayerMarks.length <= idx) nextPlayerMarks.push('pending');
    nextPlayerMarks[idx] = mark;
    if (outcome === 'goal') {
      playerScore += 1;
      nextStats.playerGoals += 1;
    } else if (outcome === 'caught' || outcome === 'saved') {
      nextStats.aiSaves += 1;
    } else {
      nextStats.playerMisses += 1;
    }
  } else {
    while (nextAiMarks.length <= idx) nextAiMarks.push('pending');
    nextAiMarks[idx] = mark;
    if (outcome === 'goal') {
      aiScore += 1;
      nextStats.aiGoals += 1;
    } else if (outcome === 'caught' || outcome === 'saved') {
      nextStats.playerSaves += 1;
    } else {
      nextStats.aiMisses += 1;
    }
  }

  return {
    ...state,
    phase: 'resolved',
    playerMarks: nextPlayerMarks,
    aiMarks: nextAiMarks,
    playerScore,
    aiScore,
    stats: nextStats,
    lastOutcome: outcome,
  };
}

/**
 * Mengecek apakah pertandingan sudah memiliki pemenang atau harus lanjut ke ronde berikutnya / sudden death.
 */
export function advanceToNextTurn(state: MatchState): MatchState {
  const majorityThreshold = Math.floor(state.maxRegularRounds / 2) + 1;

  if (state.mode === 'striker') {
    const done = countCompleted(state.playerMarks);
    if (done >= state.maxRegularRounds) {
      // Menang jika mencetak mayoritas gol (minimal 6 dari 10 percobaan)
      const winner = state.playerScore >= majorityThreshold ? 'player' : 'ai';
      return {
        ...state,
        screen: 'gameover',
        winner,
      };
    }
    const nextRound = state.round + 1;
    return {
      ...state,
      phase: 'ready',
      round: nextRound,
      turnRole: 'player_kick',
      lastOutcome: null,
      aiDifficulty: Math.min(6, Math.ceil(nextRound / 2)),
    };
  }

  if (state.mode === 'keeper') {
    const done = countCompleted(state.aiMarks);
    if (done >= state.maxRegularRounds) {
      // Menang jika berhasil menggagalkan mayoritas tendangan AI (minimal 6 dari 10 percobaan)
      const winner = state.stats.playerSaves + state.stats.aiMisses >= majorityThreshold ? 'player' : 'ai';
      return {
        ...state,
        screen: 'gameover',
        winner,
      };
    }
    const nextRound = state.round + 1;
    return {
      ...state,
      phase: 'ready',
      round: nextRound,
      turnRole: 'ai_kick',
      lastOutcome: null,
      aiDifficulty: Math.min(6, Math.ceil(nextRound / 2)),
    };
  }

  // Mode 3: Bergantian (Duel Adu Penalti 10 ronde per pihak + Sudden Death)
  const pDone = countCompleted(state.playerMarks);
  const aDone = countCompleted(state.aiMarks);

  if (!state.suddenDeath) {
    const pRem = state.maxRegularRounds - pDone;
    const aRem = state.maxRegularRounds - aDone;

    // Kemenangan dini resmi (matematis tidak mungkin dikejar)
    if (state.playerScore > state.aiScore + aRem) {
      return { ...state, screen: 'gameover', winner: 'player' };
    }
    if (state.aiScore > state.playerScore + pRem) {
      return { ...state, screen: 'gameover', winner: 'ai' };
    }

    // Jika keduanya sudah menyelesaikan seluruh ronde reguler
    if (pDone >= state.maxRegularRounds && aDone >= state.maxRegularRounds) {
      if (state.playerScore !== state.aiScore) {
        return {
          ...state,
          screen: 'gameover',
          winner: state.playerScore > state.aiScore ? 'player' : 'ai',
        };
      }
      // Masuk ke Sudden Death (ronde 11+)
      const nextRound = state.round + 1;
      return {
        ...state,
        phase: 'ready',
        round: nextRound,
        suddenDeath: true,
        turnRole: 'player_kick',
        playerMarks: [...state.playerMarks, 'pending'],
        aiMarks: [...state.aiMarks, 'pending'],
        lastOutcome: null,
        aiDifficulty: Math.min(6, Math.ceil(nextRound / 2)),
      };
    }

    // Lanjut giliran dalam ronde reguler
    if (state.turnRole === 'player_kick') {
      return {
        ...state,
        phase: 'ready',
        turnRole: 'ai_kick',
        lastOutcome: null,
      };
    } else {
      const nextRound = state.round + 1;
      return {
        ...state,
        phase: 'ready',
        round: nextRound,
        turnRole: 'player_kick',
        lastOutcome: null,
        aiDifficulty: Math.min(6, Math.ceil(nextRound / 2)),
      };
    }
  } else {
    // Sudden Death: setelah kedua pihak sama-sama menendang di ronde sudden death
    if (state.turnRole === 'player_kick') {
      return {
        ...state,
        phase: 'ready',
        turnRole: 'ai_kick',
        lastOutcome: null,
      };
    } else {
      if (state.playerScore !== state.aiScore) {
        return {
          ...state,
          screen: 'gameover',
          winner: state.playerScore > state.aiScore ? 'player' : 'ai',
        };
      }
      const nextRound = state.round + 1;
      return {
        ...state,
        phase: 'ready',
        round: nextRound,
        turnRole: 'player_kick',
        playerMarks: [...state.playerMarks, 'pending'],
        aiMarks: [...state.aiMarks, 'pending'],
        lastOutcome: null,
        aiDifficulty: 6,
      };
    }
  }
}

export function getModeLabel(mode: GameMode): string {
  if (mode === 'striker') return 'Penendang';
  if (mode === 'keeper') return 'Penjaga Gawang';
  return 'Duel Bergantian';
}
