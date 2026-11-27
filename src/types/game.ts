export type GameTab = 'guess' | 'quiz' | 'gauntlet' | 'stats';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY' | 'GAME_OVER';

export type GuessDifficultyId = 'easy' | 'classic' | 'master' | 'custom';

export interface GuessDifficultyConfig {
  id: GuessDifficultyId;
  label: string;
  min: number;
  max: number;
  maxAttempts: number;
  basePoints: number;
  description: string;
}

export type GuessDirection = 'HIGHER' | 'LOWER' | 'EXACT';

export type GuessTemperature = 'EXACT' | 'BOILING' | 'WARM' | 'COOL' | 'FREEZING';

export interface GuessEntry {
  attempt: number;
  value: number;
  direction: GuessDirection;
  temperature: GuessTemperature;
  distance: number;
}

export type QuizCategory =
  | 'All'
  | 'Number Trivia'
  | 'Mathematics'
  | 'Science'
  | 'History'
  | 'Computing';

export type QuizDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface QuizQuestion {
  id: string;
  category: Exclude<QuizCategory, 'All'>;
  difficulty: QuizDifficulty;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  clue: string;
}

export interface MatchRecord {
  id: string;
  mode: 'Number Guess' | 'Quiz Challenge' | 'Gauntlet';
  detail: string;
  score: number;
  won: boolean;
  accuracyLabel: string;
  timestamp: number;
}

export interface PlayerStats {
  totalGames: number;
  totalWins: number;
  highScoreGuess: number;
  highScoreQuiz: number;
  highScoreGauntlet: number;
  bestGuessStreak: number;
  currentGuessStreak: number;
  bestQuizStreak: number;
  totalQuizAnswered: number;
  totalQuizCorrect: number;
  history: MatchRecord[];
}
