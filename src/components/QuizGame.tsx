import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Lightbulb,
  RotateCcw,
  Split,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { QUIZ_QUESTIONS } from '../data/quizQuestions';
import { GameState, QuizCategory, QuizQuestion } from '../types/game';
import { sound } from '../utils/sound';

const CATEGORIES: QuizCategory[] = [
  'All',
  'Number Trivia',
  'Mathematics',
  'Science',
  'Computing',
  'History',
];

const ROUND_LENGTHS = [5, 10, 15] as const;

interface QuizAnswerRecord {
  question: QuizQuestion;
  selectedIndex: number | null;
  isCorrect: boolean;
  pointsEarned: number;
}

interface QuizGameProps {
  muted: boolean;
  onToggleMute: () => void;
  resetSignal: number;
  bestScore: number;
  bestStreak: number;
  onFinishQuiz: (result: {
    won: boolean;
    score: number;
    detail: string;
    accuracyLabel: string;
    quizAnswered: number;
    quizCorrect: number;
    quizBestStreak: number;
  }) => void;
}

function shuffleQuestions(list: QuizQuestion[]): QuizQuestion[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function QuizGame({
  muted,
  onToggleMute,
  resetSignal,
  bestScore,
  bestStreak,
  onFinishQuiz,
}: QuizGameProps) {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [selectedCategory, setSelectedCategory] = useState<QuizCategory>('All');
  const [roundLength, setRoundLength] = useState<number>(10);
  const [timedMode, setTimedMode] = useState<boolean>(false);

  const [deck, setDeck] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [hasAnswered, setHasAnswered] = useState<boolean>(false);
  const [timedOut, setTimedOut] = useState<boolean>(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(20);

  const [score, setScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [maxRoundStreak, setMaxRoundStreak] = useState<number>(0);
  const [records, setRecords] = useState<QuizAnswerRecord[]>([]);

  // Lifelines (1 each per round)
  const [fiftyUsed, setFiftyUsed] = useState<boolean>(false);
  const [eliminatedIndices, setEliminatedIndices] = useState<number[]>([]);
  const [clueUsed, setClueUsed] = useState<boolean>(false);
  const [clueVisible, setClueVisible] = useState<boolean>(false);

  const lastResetRef = useRef(resetSignal);

  useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      setGameState('TITLE_MENU');
    }
  }, [resetSignal]);

  const availablePool = useMemo(() => {
    if (selectedCategory === 'All') return QUIZ_QUESTIONS;
    return QUIZ_QUESTIONS.filter((q) => q.category === selectedCategory);
  }, [selectedCategory]);

  const effectiveLength = Math.min(roundLength, availablePool.length);

  const startQuiz = useCallback(() => {
    const pool =
      selectedCategory === 'All'
        ? QUIZ_QUESTIONS
        : QUIZ_QUESTIONS.filter((q) => q.category === selectedCategory);
    const picked = shuffleQuestions(pool).slice(0, Math.min(roundLength, pool.length));
    setDeck(picked);
    setCurrentIndex(0);
    setSelectedOption(null);
    setHasAnswered(false);
    setTimedOut(false);
    setSecondsLeft(20);
    setScore(0);
    setStreak(0);
    setMaxRoundStreak(0);
    setRecords([]);
    setFiftyUsed(false);
    setEliminatedIndices([]);
    setClueUsed(false);
    setClueVisible(false);
    setGameState('PLAYING');
    sound.tap();
  }, [selectedCategory, roundLength]);

  const currentQuestion = deck[currentIndex] ?? null;

  const handleAnswer = useCallback(
    (optIdx: number | null, isTimeout = false) => {
      if (!currentQuestion || hasAnswered) return;
      if (optIdx !== null && eliminatedIndices.includes(optIdx)) return;

      const isCorrect = optIdx === currentQuestion.correctIndex;
      let pointsEarned = 0;

      if (isCorrect) {
        const base =
          currentQuestion.difficulty === 'Hard'
            ? 150
            : currentQuestion.difficulty === 'Medium'
            ? 120
            : 100;
        const nextStreak = streak + 1;
        const streakBonus = Math.min(4, nextStreak - 1) * 25;
        const speedBonus = timedMode ? secondsLeft * 3 : 0;
        pointsEarned = base + streakBonus + speedBonus;
        setScore((prev) => prev + pointsEarned);
        setStreak(nextStreak);
        setMaxRoundStreak((prev) => Math.max(prev, nextStreak));
        sound.correct();
      } else {
        setStreak(0);
        sound.wrong();
      }

      setSelectedOption(optIdx);
      setTimedOut(isTimeout);
      setHasAnswered(true);
      setRecords((prev) => [
        ...prev,
        {
          question: currentQuestion,
          selectedIndex: optIdx,
          isCorrect,
          pointsEarned,
        },
      ]);
    },
    [currentQuestion, hasAnswered, eliminatedIndices, streak, timedMode, secondsLeft]
  );

  // Countdown timer when timedMode is active
  useEffect(() => {
    if (gameState !== 'PLAYING' || !timedMode || hasAnswered) return;
    if (secondsLeft <= 0) {
      handleAnswer(null, true);
      return;
    }
    const id = window.setTimeout(() => {
      setSecondsLeft((s) => s - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [gameState, timedMode, hasAnswered, secondsLeft, handleAnswer]);

  const handleNext = useCallback(() => {
    if (!hasAnswered) return;
    if (currentIndex + 1 >= deck.length) {
      const correctCount = records.filter((r) => r.isCorrect).length;
      const pct = Math.round((correctCount / Math.max(1, deck.length)) * 100);
      const won = pct >= 60;
      if (won) sound.victory();
      setGameState('ROUND_SUMMARY');
      onFinishQuiz({
        won,
        score,
        detail: `${selectedCategory} · ${deck.length} Qs${timedMode ? ' · Timed' : ''}`,
        accuracyLabel: `${correctCount}/${deck.length} (${pct}%)`,
        quizAnswered: deck.length,
        quizCorrect: correctCount,
        quizBestStreak: maxRoundStreak,
      });
      return;
    }

    sound.tap();
    setCurrentIndex((i) => i + 1);
    setSelectedOption(null);
    setHasAnswered(false);
    setTimedOut(false);
    setSecondsLeft(20);
    setEliminatedIndices([]);
    setClueVisible(false);
  }, [
    hasAnswered,
    currentIndex,
    deck.length,
    records,
    score,
    selectedCategory,
    timedMode,
    maxRoundStreak,
    onFinishQuiz,
  ]);

  const useFiftyFifty = () => {
    if (!currentQuestion || fiftyUsed || hasAnswered) return;
    const wrongIndices = [0, 1, 2, 3].filter(
      (idx) => idx !== currentQuestion.correctIndex
    );
    // Pick 2 random wrong indices
    const shuffled = [...wrongIndices].sort(() => Math.random() - 0.5);
    setEliminatedIndices(shuffled.slice(0, 2));
    setFiftyUsed(true);
    sound.hint();
  };

  const useClue = () => {
    if (!currentQuestion || clueUsed || hasAnswered) return;
    setClueVisible(true);
    setClueUsed(true);
    sound.hint();
  };

  // Keyboard shortcuts for Quiz
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!hasAnswered) {
        if (e.key === '1' || e.key.toLowerCase() === 'a') handleAnswer(0);
        else if (e.key === '2' || e.key.toLowerCase() === 'b') handleAnswer(1);
        else if (e.key === '3' || e.key.toLowerCase() === 'c') handleAnswer(2);
        else if (e.key === '4' || e.key.toLowerCase() === 'd') handleAnswer(3);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, hasAnswered, handleAnswer, handleNext]);

  if (gameState === 'TITLE_MENU') {
    return (
      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 animate-pop">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-stretch">
          {/* Left Rules & CTA */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <div>
              <p className="text-xs font-medium text-blue-600">
                Mode 02 · Knowledge & Logic
              </p>
              <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
                Trivia & Number Quiz
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Test your instincts across number trivia, mathematics, science, computing, and world history. Chain correct answers to build streak multipliers.
              </p>

              <div className="mt-6 border-t border-slate-100 pt-5 space-y-3 text-sm text-slate-600">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-medium text-slate-900">Topic Pool</span>
                  <span className="text-slate-700">
                    {selectedCategory} ({availablePool.length} questions)
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-medium text-slate-900">Round Length</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {effectiveLength} questions
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-medium text-slate-900">Lifelines</span>
                  <span className="text-slate-700">1 × 50/50 · 1 × Clue</span>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-medium text-slate-900">Personal Best</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {bestScore} pts · {bestStreak} streak
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <button
                type="button"
                onClick={startQuiz}
                className="w-full py-3 px-6 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                Start Quiz
              </button>
            </div>
          </div>

          {/* Right Configuration */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Select Category
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat;
                  const count =
                    cat === 'All'
                      ? QUIZ_QUESTIONS.length
                      : QUIZ_QUESTIONS.filter((q) => q.category === cat).length;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        sound.tap();
                        setSelectedCategory(cat);
                      }}
                      className={`p-3.5 text-left rounded-xl border transition-all cursor-pointer ${
                        active
                          ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="text-sm font-semibold text-slate-900 whitespace-nowrap truncate">
                        {cat}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        {count} questions
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Questions per Round
                </h3>
                <div className="mt-3 flex items-center gap-2 p-1 bg-slate-100 rounded-lg">
                  {ROUND_LENGTHS.map((len) => {
                    const active = roundLength === len;
                    return (
                      <button
                        key={len}
                        type="button"
                        onClick={() => {
                          sound.tap();
                          setRoundLength(len);
                        }}
                        className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {len} Qs
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Pace & Bonus
                </h3>
                <div className="mt-3 flex items-center gap-2 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      sound.tap();
                      setTimedMode(false);
                    }}
                    className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      !timedMode
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Untimed
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.tap();
                      setTimedMode(true);
                    }}
                    className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      timedMode
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    20s Speed Bonus
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (gameState === 'ROUND_SUMMARY') {
    const correctCount = records.filter((r) => r.isCorrect).length;
    const accuracy = Math.round((correctCount / Math.max(1, records.length)) * 100);
    return (
      <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6 animate-pop">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <p
                className={`text-xs font-semibold ${
                  accuracy >= 60 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {accuracy >= 60 ? 'Quiz Completed' : 'Round Finished'}
              </p>
              <h1 className="mt-1 font-display text-3xl font-bold text-slate-900">
                {correctCount} of {records.length} Correct ({accuracy}%)
              </h1>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Total Score</div>
              <div className="font-mono text-3xl font-bold tabular-nums text-slate-900">
                {score}
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-4 text-sm">
            <div>
              <div className="text-xs text-slate-500">Category</div>
              <div className="mt-1 font-medium text-slate-900">{selectedCategory}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Best Streak</div>
              <div className="mt-1 font-mono tabular-nums font-medium text-slate-900">
                {maxRoundStreak} in a row
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Mode</div>
              <div className="mt-1 font-medium text-slate-900">
                {timedMode ? '20s Timed' : 'Untimed'}
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <h2 className="text-xs font-semibold text-slate-500">Question Review</h2>
            <div className="mt-3 divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {records.map((rec, idx) => (
                <div key={rec.question.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">
                      <span className="font-mono text-xs text-slate-400 mr-2">
                        {idx + 1}.
                      </span>
                      {rec.question.prompt}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Answer: <strong className="text-slate-800">{rec.question.options[rec.question.correctIndex]}</strong>
                      {!rec.isCorrect && rec.selectedIndex !== null && (
                        <span> · You picked {rec.question.options[rec.selectedIndex]}</span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                      rec.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {rec.isCorrect ? `+${rec.pointsEarned}` : 'Missed'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={startQuiz}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Play Again
            </button>
            <button
              type="button"
              onClick={() => setGameState('TITLE_MENU')}
              className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Change Settings
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!currentQuestion) return null;

  const optionLabels = ['A', 'B', 'C', 'D'] as const;

  return (
    <section className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8 animate-pop">
      {/* Unobtrusive Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
          <span className="font-mono tabular-nums font-semibold text-slate-900">
            Q{currentIndex + 1} / {deck.length}
          </span>
          <span className="font-mono tabular-nums text-slate-500">
            Score: <strong className="text-slate-900">{score}</strong>
          </span>
          <span className="font-mono tabular-nums text-slate-500">
            Streak: <strong className="text-slate-900">{streak}</strong>
          </span>
          {timedMode && (
            <span
              className={`inline-flex items-center gap-1 font-mono tabular-nums font-semibold ${
                secondsLeft <= 5 ? 'text-rose-600' : 'text-slate-700'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {secondsLeft}s
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            {muted ? 'Muted' : 'Sound On'}
          </button>
          <button
            type="button"
            onClick={() => setGameState('TITLE_MENU')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Quit
          </button>
        </div>
      </div>

      {/* Progress & Timer Line */}
      <div className="mt-4 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
        <div
          className="h-full bg-blue-600 transition-all duration-200"
          style={{
            width: `${((currentIndex + (hasAnswered ? 1 : 0)) / deck.length) * 100}%`,
          }}
        />
      </div>

      {/* Question Surface */}
      <div className="mt-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs font-medium text-slate-500">
            {currentQuestion.category} · {currentQuestion.difficulty}
          </div>

          {/* Lifelines */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={fiftyUsed || hasAnswered}
              onClick={useFiftyFifty}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Split className="w-3.5 h-3.5" />
              50/50
            </button>
            <button
              type="button"
              disabled={clueUsed || hasAnswered}
              onClick={useClue}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
              Clue
            </button>
          </div>
        </div>

        <h2 className="mt-4 font-display text-xl sm:text-2xl font-bold leading-snug text-slate-900">
          {currentQuestion.prompt}
        </h2>

        {clueVisible && (
          <p className="mt-3 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5">
            Clue: {currentQuestion.clue}
          </p>
        )}

        {/* Answer Options */}
        <div className="mt-6 grid grid-cols-1 gap-3">
          {currentQuestion.options.map((option, idx) => {
            const isEliminated = eliminatedIndices.includes(idx);
            const isCorrectOpt = idx === currentQuestion.correctIndex;
            const isSelected = idx === selectedOption;

            let cardStyle =
              'border-slate-200 bg-white hover:border-blue-400 hover:bg-slate-50/70 text-slate-900';

            if (isEliminated) {
              cardStyle = 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed';
            } else if (hasAnswered) {
              if (isCorrectOpt) {
                cardStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500';
              } else if (isSelected && !isCorrectOpt) {
                cardStyle = 'border-rose-400 bg-rose-50 text-rose-950';
              } else {
                cardStyle = 'border-slate-200 bg-white text-slate-400';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={hasAnswered || isEliminated}
                onClick={() => handleAnswer(idx)}
                className={`w-full flex items-center justify-between gap-4 rounded-xl border px-4 py-3.5 text-left transition-all cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${cardStyle}`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="font-mono text-xs font-semibold text-slate-400 shrink-0 w-5">
                    {optionLabels[idx]}
                  </span>
                  <span
                    className={`text-sm sm:text-base font-medium ${
                      isEliminated ? 'line-through' : ''
                    }`}
                  >
                    {option}
                  </span>
                </div>

                {hasAnswered && isCorrectOpt && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                    <Check className="w-4 h-4" />
                    Correct
                  </span>
                )}
                {hasAnswered && isSelected && !isCorrectOpt && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 shrink-0">
                    <X className="w-4 h-4" />
                    Your Pick
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Explanation & Next Action */}
        {hasAnswered && (
          <div className="mt-6 border-t border-slate-100 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-pop">
            <div className="text-sm text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-900 mr-1.5">
                {timedOut
                  ? "Time's up."
                  : selectedOption === currentQuestion.correctIndex
                  ? 'Spot on.'
                  : 'Not quite.'}
              </span>
              {currentQuestion.explanation}
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {currentIndex + 1 >= deck.length ? 'View Results' : 'Next Question'}
            </button>
          </div>
        )}

        <p className="mt-4 text-xs text-slate-400">
          Keyboard: press 1–4 (or A–D) to select, Enter to continue.
        </p>
      </div>
    </section>
  );
}
