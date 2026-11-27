import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Delete,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { QUIZ_QUESTIONS } from '../data/quizQuestions';
import { GameState, QuizQuestion } from '../types/game';
import { sound } from '../utils/sound';

interface GauntletGameProps {
  muted: boolean;
  onToggleMute: () => void;
  resetSignal: number;
  bestScore: number;
  onFinishGauntlet: (result: {
    won: boolean;
    score: number;
    detail: string;
    accuracyLabel: string;
    quizAnswered: number;
    quizCorrect: number;
  }) => void;
}

type StageKind = 'QUIZ' | 'NUMBER';

interface GauntletStage {
  stageNumber: number;
  kind: StageKind;
  label: string;
  rangeMin?: number;
  rangeMax?: number;
  baseAttempts?: number;
}

const STAGES: GauntletStage[] = [
  { stageNumber: 1, kind: 'QUIZ', label: 'Stage 1 · Trivia Boost' },
  {
    stageNumber: 2,
    kind: 'NUMBER',
    label: 'Stage 2 · Vault Lock I',
    rangeMin: 1,
    rangeMax: 50,
    baseAttempts: 5,
  },
  { stageNumber: 3, kind: 'QUIZ', label: 'Stage 3 · Trivia Boost' },
  {
    stageNumber: 4,
    kind: 'NUMBER',
    label: 'Stage 4 · Vault Lock II',
    rangeMin: 1,
    rangeMax: 100,
    baseAttempts: 6,
  },
  { stageNumber: 5, kind: 'QUIZ', label: 'Stage 5 · Final Boost' },
  {
    stageNumber: 6,
    kind: 'NUMBER',
    label: 'Stage 6 · Master Vault',
    rangeMin: 1,
    rangeMax: 200,
    baseAttempts: 7,
  },
];

export function GauntletGame({
  muted,
  onToggleMute,
  resetSignal,
  bestScore,
  onFinishGauntlet,
}: GauntletGameProps) {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [stageIdx, setStageIdx] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [shields, setShields] = useState<number>(2);
  const [quizCorrectCount, setQuizCorrectCount] = useState<number>(0);
  const [quizAnsweredCount, setQuizAnsweredCount] = useState<number>(0);

  // Boost earned from preceding quiz stage
  const [earnedBoost, setEarnedBoost] = useState<boolean>(false);

  // Quiz state
  const [quizDeck, setQuizDeck] = useState<QuizQuestion[]>([]);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [quizAnswered, setQuizAnswered] = useState<boolean>(false);

  // Number state
  const [target, setTarget] = useState<number>(25);
  const [lowBound, setLowBound] = useState<number>(1);
  const [highBound, setHighBound] = useState<number>(50);
  const [attemptsLeft, setAttemptsLeft] = useState<number>(5);
  const [guessInput, setGuessInput] = useState<string>('');
  const [lastFeedback, setLastFeedback] = useState<string>('');
  const [lockCleared, setLockCleared] = useState<boolean | null>(null);

  const lastResetRef = useRef(resetSignal);

  useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      setGameState('TITLE_MENU');
    }
  }, [resetSignal]);

  const setupNumberStage = useCallback(
    (stage: GauntletStage, hasBoost: boolean) => {
      const min = stage.rangeMin ?? 1;
      const max = stage.rangeMax ?? 50;
      const secret = min + Math.floor(Math.random() * (max - min + 1));

      let startLow = min;
      let startHigh = max;
      let attempts = stage.baseAttempts ?? 6;

      if (hasBoost) {
        attempts += 1;
        // Narrow range to ~65% around target safely without revealing exact location
        const windowSize = Math.max(10, Math.round((max - min + 1) * 0.65));
        const offset = Math.floor(Math.random() * Math.max(1, windowSize - 4));
        startLow = Math.max(min, secret - offset);
        startHigh = Math.min(max, startLow + windowSize - 1);
        if (secret > startHigh) {
          startHigh = secret;
          startLow = Math.max(min, startHigh - windowSize + 1);
        }
      }

      setTarget(secret);
      setLowBound(startLow);
      setHighBound(startHigh);
      setAttemptsLeft(attempts);
      setGuessInput('');
      setLastFeedback(
        hasBoost
          ? `Quiz boost active: range narrowed to ${startLow}–${startHigh} with +1 attempt.`
          : `Crack the secret number between ${startLow} and ${startHigh}.`
      );
      setLockCleared(null);
    },
    []
  );

  const startGauntlet = () => {
    const shuffled = [...QUIZ_QUESTIONS].sort(() => Math.random() - 0.5).slice(0, 3);
    setQuizDeck(shuffled);
    setStageIdx(0);
    setScore(0);
    setShields(2);
    setQuizCorrectCount(0);
    setQuizAnsweredCount(0);
    setEarnedBoost(false);
    setQuizSelected(null);
    setQuizAnswered(false);
    setGameState('PLAYING');
    sound.tap();
  };

  const currentStage = STAGES[stageIdx];
  const currentQuizIdx = Math.floor(stageIdx / 2);
  const currentQuizQ = quizDeck[currentQuizIdx] ?? null;

  const advanceStage = useCallback(
    (nextScore: number, nextShields: number, boostForNext: boolean, qAnswered: number, qCorrect: number) => {
      if (nextShields <= 0 || stageIdx + 1 >= STAGES.length) {
        const won = nextShields > 0 && stageIdx + 1 >= STAGES.length;
        if (won) sound.victory();
        setGameState('ROUND_SUMMARY');
        onFinishGauntlet({
          won,
          score: nextScore,
          detail: won ? 'All 6 Stages Cleared' : `Stopped at Stage ${stageIdx + 1}`,
          accuracyLabel: `${qCorrect}/3 quiz · ${nextShields} shields`,
          quizAnswered: qAnswered,
          quizCorrect: qCorrect,
        });
        return;
      }

      const nextIdx = stageIdx + 1;
      const nextStage = STAGES[nextIdx];
      setStageIdx(nextIdx);
      setEarnedBoost(boostForNext);

      if (nextStage.kind === 'NUMBER') {
        setupNumberStage(nextStage, boostForNext);
      } else {
        setQuizSelected(null);
        setQuizAnswered(false);
      }
    },
    [stageIdx, onFinishGauntlet, setupNumberStage]
  );

  const handleQuizPick = (optIdx: number) => {
    if (quizAnswered || !currentQuizQ) return;
    const isCorrect = optIdx === currentQuizQ.correctIndex;
    setQuizSelected(optIdx);
    setQuizAnswered(true);
    setQuizAnsweredCount((c) => c + 1);
    if (isCorrect) {
      setQuizCorrectCount((c) => c + 1);
      setScore((s) => s + 150);
      setEarnedBoost(true);
      sound.correct();
    } else {
      setEarnedBoost(false);
      sound.wrong();
    }
  };

  const handleGuessSubmit = useCallback(() => {
    if (currentStage.kind !== 'NUMBER' || lockCleared !== null) return;
    const val = Number(guessInput);
    if (!guessInput.trim() || !Number.isInteger(val)) return;
    if (val < lowBound || val > highBound) {
      setLastFeedback(`Stay inside the active window: ${lowBound} to ${highBound}.`);
      return;
    }

    setGuessInput('');
    if (val === target) {
      const bonus = 200 + (attemptsLeft - 1) * 45;
      setScore((s) => s + bonus);
      setLockCleared(true);
      setLastFeedback(`Unlocked! ${target} was the secret number (+${bonus} pts).`);
      sound.correct();
      return;
    }

    const nextAttempts = attemptsLeft - 1;
    setAttemptsLeft(nextAttempts);

    if (val < target) {
      setLowBound(val + 1);
      sound.higher();
      if (nextAttempts > 0) {
        setLastFeedback(`Higher than ${val} · Window is now ${val + 1}–${highBound}.`);
      }
    } else {
      setHighBound(val - 1);
      sound.lower();
      if (nextAttempts > 0) {
        setLastFeedback(`Lower than ${val} · Window is now ${lowBound}–${val - 1}.`);
      }
    }

    if (nextAttempts <= 0) {
      setShields((sh) => sh - 1);
      setLockCleared(false);
      setLastFeedback(`Lock failed — the number was ${target}. Lost 1 shield.`);
      sound.wrong();
    }
  }, [currentStage.kind, lockCleared, guessInput, lowBound, highBound, target, attemptsLeft]);

  // Keyboard support during Gauntlet
  useEffect(() => {
    if (gameState !== 'PLAYING' || currentStage.kind !== 'NUMBER' || lockCleared !== null) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        sound.tap();
        setGuessInput((prev) => (prev.length >= 4 ? prev : prev === '0' ? e.key : prev + e.key));
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        sound.tap();
        setGuessInput((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleGuessSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, currentStage.kind, lockCleared, handleGuessSubmit]);

  if (gameState === 'TITLE_MENU') {
    return (
      <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 animate-pop">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10">
          <p className="text-xs font-medium text-blue-600">
            Mode 03 · Combined Hybrid Run
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
            The 6-Stage Number & Quiz Gauntlet
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
            Alternate between trivia questions and number vault locks. Every quiz question you answer correctly shrinks the upcoming number range and grants a bonus attempt. You begin with 2 shields—survive all 6 stages to clear the Gauntlet.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-slate-100 pt-6">
            <div>
              <div className="text-xs font-medium text-slate-500">Stages 1, 3, 5</div>
              <div className="mt-1 font-display text-base font-semibold text-slate-900">
                Quiz Boosts
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Correct answers earn +150 pts and narrow the next lock.
              </p>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Stages 2, 4, 6</div>
              <div className="mt-1 font-display text-base font-semibold text-slate-900">
                Number Locks
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Escalating ranges: 1–50, 1–100, and 1–200.
              </p>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Personal Best</div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
                {bestScore} pts
              </div>
              <p className="mt-1 text-xs text-slate-600">
                2 Shields protect you against missed locks.
              </p>
            </div>
          </div>

          <div className="mt-8">
            <button
              type="button"
              onClick={startGauntlet}
              className="px-6 py-3 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer"
            >
              Start Gauntlet
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (gameState === 'ROUND_SUMMARY') {
    const survived = shields > 0;
    return (
      <section className="mx-auto max-w-2xl px-4 py-10 sm:px-6 animate-pop">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <p
            className={`text-xs font-semibold ${
              survived ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {survived ? 'Gauntlet Cleared' : 'Shields Depleted'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-slate-900">
            {survived
              ? 'All 6 Stages Completed'
              : `Stopped at Stage ${stageIdx + 1}`}
          </h1>

          <div className="mt-6 grid grid-cols-3 gap-4 border-t border-slate-100 pt-5 text-sm">
            <div>
              <div className="text-xs text-slate-500">Final Score</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                {score}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Quiz Boosts Won</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                {quizCorrectCount} / 3
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Shields Remaining</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                {shields} / 2
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-3">
            <button
              type="button"
              onClick={startGauntlet}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Play Again
            </button>
            <button
              type="button"
              onClick={() => setGameState('TITLE_MENU')}
              className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Back to Overview
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8 animate-pop">
      {/* Unobtrusive Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
          <span className="font-display font-semibold text-slate-900">
            {currentStage.label}
          </span>
          <span className="font-mono tabular-nums text-slate-500">
            Score: <strong className="text-slate-900">{score}</strong>
          </span>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-600">
            <Shield className="w-3.5 h-3.5 text-blue-600" />
            {shields} Shields
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-slate-900 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            {muted ? 'Muted' : 'Sound On'}
          </button>
          <button
            type="button"
            onClick={() => setGameState('TITLE_MENU')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Quit
          </button>
        </div>
      </div>

      {/* 6-Stage Stepper */}
      <div className="mt-4 grid grid-cols-6 gap-1.5">
        {STAGES.map((st, idx) => (
          <div
            key={st.stageNumber}
            className={`h-1.5 rounded-full transition-colors ${
              idx < stageIdx
                ? 'bg-emerald-500'
                : idx === stageIdx
                ? 'bg-blue-600'
                : 'bg-slate-200'
            }`}
          />
        ))}
      </div>

      {/* Active Stage Content */}
      {currentStage.kind === 'QUIZ' && currentQuizQ ? (
        <div className="mt-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="text-xs font-medium text-slate-500">
            {currentQuizQ.category} · Answer correctly to narrow the next Number Lock
          </div>
          <h2 className="mt-3 font-display text-xl sm:text-2xl font-bold text-slate-900">
            {currentQuizQ.prompt}
          </h2>

          <div className="mt-6 grid grid-cols-1 gap-3">
            {currentQuizQ.options.map((opt, idx) => {
              const isCorrect = idx === currentQuizQ.correctIndex;
              const isPicked = idx === quizSelected;
              let style =
                'border-slate-200 bg-white hover:border-blue-400 hover:bg-slate-50 text-slate-900';
              if (quizAnswered) {
                if (isCorrect) {
                  style = 'border-emerald-500 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500';
                } else if (isPicked) {
                  style = 'border-rose-400 bg-rose-50 text-rose-950';
                } else {
                  style = 'border-slate-200 bg-white text-slate-400';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={quizAnswered}
                  onClick={() => handleQuizPick(idx)}
                  className={`w-full flex items-center justify-between gap-4 rounded-xl border px-4 py-3.5 text-left transition-all cursor-pointer disabled:cursor-default ${style}`}
                >
                  <span className="text-sm sm:text-base font-medium">{opt}</span>
                  {quizAnswered && isCorrect && (
                    <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                  )}
                  {quizAnswered && isPicked && !isCorrect && (
                    <X className="w-4 h-4 text-rose-700 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {quizAnswered && (
            <div className="mt-6 border-t border-slate-100 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-sm text-slate-600">
                <strong className="text-slate-900 mr-1.5">
                  {quizSelected === currentQuizQ.correctIndex
                    ? 'Boost Earned!'
                    : 'No Boost.'}
                </strong>
                {currentQuizQ.explanation}
              </p>
              <button
                type="button"
                onClick={() =>
                  advanceStage(
                    score,
                    shields,
                    quizSelected === currentQuizQ.correctIndex,
                    quizAnsweredCount,
                    quizCorrectCount
                  )
                }
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Enter Number Lock
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-slate-500">
                Active Window · {earnedBoost ? 'Boosted (-35% range, +1 try)' : 'Standard Lock'}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-700">
                {lowBound} – {highBound}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Attempts Left</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                {attemptsLeft}
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 flex items-center gap-2.5">
            {lastFeedback.startsWith('Higher') && (
              <ArrowUp className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            {lastFeedback.startsWith('Lower') && (
              <ArrowDown className="w-4 h-4 text-sky-600 shrink-0" />
            )}
            <span>{lastFeedback}</span>
          </div>

          {lockCleared === null ? (
            <>
              <div className="mt-5 flex items-stretch gap-3">
                <div className="flex-1 flex items-center justify-between rounded-lg border border-slate-300 bg-white px-4 py-3">
                  <span className="text-xs font-medium text-slate-400">Guess</span>
                  <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                    {guessInput || '—'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleGuessSubmit}
                  className="px-6 py-3 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Submit
                </button>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      sound.tap();
                      setGuessInput((p) => (p.length >= 4 ? p : p === '0' ? d : p + d));
                    }}
                    className="h-11 rounded-lg border border-slate-200 bg-slate-50/70 font-mono text-base font-semibold text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    sound.tap();
                    setGuessInput(String(Math.floor((lowBound + highBound) / 2)));
                  }}
                  className="h-11 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                >
                  Mid ({Math.floor((lowBound + highBound) / 2)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.tap();
                    setGuessInput((p) => (p.length >= 4 ? p : p === '0' ? '0' : p + '0'));
                  }}
                  className="h-11 rounded-lg border border-slate-200 bg-slate-50/70 font-mono text-base font-semibold text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.tap();
                    setGuessInput((p) => p.slice(0, -1));
                  }}
                  aria-label="Backspace"
                  className="h-11 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <Delete className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() =>
                  advanceStage(
                    score,
                    shields,
                    false,
                    quizAnsweredCount,
                    quizCorrectCount
                  )
                }
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
              >
                {shields <= 0 || stageIdx + 1 >= STAGES.length
                  ? 'Finish Gauntlet'
                  : 'Continue to Next Stage'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
