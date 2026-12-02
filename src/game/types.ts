import type { LimbId } from '../puppet/rigConfig';

export type GameMode = 'striker' | 'keeper' | 'duel';

export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type TurnRole = 'player_kick' | 'ai_kick';

export type KickOutcome = 'goal' | 'caught' | 'saved' | 'post' | 'missed';

export type CatchStyle =
  | 'two_hands_clamp'
  | 'body_trap'
  | 'head_butt'
  | 'two_legs_clamp'
  | 'post_limb_pin'
  | 'post_head_pin'
  | 'silly_trick';

export type KeeperEmotion = 'idle' | 'celebrate' | 'disappointed';

export type RoundMark = 'pending' | 'goal' | 'saved' | 'missed';

export type RoundPhase =
  | 'ready'       // Menunggu aksi / tiupan peluit & persiapan
  | 'aiming'      // Pemain menarik bidikan (mode penendang) atau AI bersiap menendang (mode kiper)
  | 'flight'      // Bola meluncur menuju gawang
  | 'caught'      // Bola menempel sesaat pada kiper Wayang
  | 'resolved';   // Hasil ronde ditampilkan sebelum lanjut ke ronde berikutnya

export type CalloutType =
  | 'GOL!'
  | 'TERTANGKAP!'
  | 'DITEPIS!'
  | 'TIANG!'
  | 'MELESET!'
  | 'GILIRANMU!';

export interface MatchStats {
  playerGoals: number;
  aiGoals: number;
  playerSaves: number;
  aiSaves: number;
  playerMisses: number;
  aiMisses: number;
  totalKicksTaken: number;
}

export interface MatchState {
  mode: GameMode;
  difficulty: DifficultyLevel;
  screen: GameScreenState;
  phase: RoundPhase;
  /** Ronde saat ini (1-indexed) */
  round: number;
  /** Maksimal ronde reguler (10 untuk semua mode) */
  maxRegularRounds: number;
  suddenDeath: boolean;
  turnRole: TurnRole;
  /** Mark per tendangan untuk pemain & AI */
  playerMarks: RoundMark[];
  aiMarks: RoundMark[];
  playerScore: number;
  aiScore: number;
  stats: MatchStats;
  lastOutcome: KickOutcome | null;
  winner: 'player' | 'ai' | 'draw' | null;
  /** Tingkat kesulitan AI (1..6) meningkat bertahap tiap ronde */
  aiDifficulty: number;
}

export interface KickParameters {
  /** Target koordinat dunia pada bidang gawang (z = GOAL_Z) */
  targetX: number;
  targetY: number;
  /** Kekuatan tendangan [0.15 .. 1.0] */
  power: number;
  /** Efek lengkung / curve spin [-1 .. +1], positif = melengkung ke kanan (+X) */
  curve: number;
}

export interface HitCapsule {
  part: 'body' | LimbId;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  radius: number;
}
