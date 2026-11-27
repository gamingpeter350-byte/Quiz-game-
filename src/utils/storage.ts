import { MatchRecord, PlayerStats } from '../types/game';

const STORAGE_KEY = 'numina_player_stats_v1';
const SOUND_MUTED_KEY = 'numina_sound_muted_v1';

export const DEFAULT_STATS: PlayerStats = {
  totalGames: 0,
  totalWins: 0,
  highScoreGuess: 0,
  highScoreQuiz: 0,
  highScoreGauntlet: 0,
  bestGuessStreak: 0,
  currentGuessStreak: 0,
  bestQuizStreak: 0,
  totalQuizAnswered: 0,
  totalQuizCorrect: 0,
  history: [],
};

export function loadStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      ...DEFAULT_STATS,
      ...parsed,
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function saveStats(stats: PlayerStats): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStats(): PlayerStats {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return { ...DEFAULT_STATS };
}

export function appendMatchRecord(
  current: PlayerStats,
  record: Omit<MatchRecord, 'id' | 'timestamp'>,
  extras?: {
    quizAnswered?: number;
    quizCorrect?: number;
    quizBestStreak?: number;
  }
): PlayerStats {
  const newRecord: MatchRecord = {
    ...record,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
  };

  let currentGuessStreak = current.currentGuessStreak;
  let bestGuessStreak = current.bestGuessStreak;

  if (record.mode === 'Number Guess') {
    if (record.won) {
      currentGuessStreak += 1;
      bestGuessStreak = Math.max(bestGuessStreak, currentGuessStreak);
    } else {
      currentGuessStreak = 0;
    }
  }

  const next: PlayerStats = {
    totalGames: current.totalGames + 1,
    totalWins: current.totalWins + (record.won ? 1 : 0),
    highScoreGuess:
      record.mode === 'Number Guess'
        ? Math.max(current.highScoreGuess, record.score)
        : current.highScoreGuess,
    highScoreQuiz:
      record.mode === 'Quiz Challenge'
        ? Math.max(current.highScoreQuiz, record.score)
        : current.highScoreQuiz,
    highScoreGauntlet:
      record.mode === 'Gauntlet'
        ? Math.max(current.highScoreGauntlet, record.score)
        : current.highScoreGauntlet,
    currentGuessStreak,
    bestGuessStreak,
    bestQuizStreak: Math.max(
      current.bestQuizStreak,
      extras?.quizBestStreak ?? 0
    ),
    totalQuizAnswered: current.totalQuizAnswered + (extras?.quizAnswered ?? 0),
    totalQuizCorrect: current.totalQuizCorrect + (extras?.quizCorrect ?? 0),
    history: [newRecord, ...current.history].slice(0, 25),
  };

  saveStats(next);
  return next;
}

export function loadMutedPref(): boolean {
  try {
    return localStorage.getItem(SOUND_MUTED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveMutedPref(muted: boolean): void {
  try {
    localStorage.setItem(SOUND_MUTED_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore
  }
}
