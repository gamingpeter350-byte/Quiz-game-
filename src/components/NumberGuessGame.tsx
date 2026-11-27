import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Delete,
  Lightbulb,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  GameState,
  GuessDifficultyConfig,
  GuessDifficultyId,
  GuessEntry,
  GuessTemperature,
} from '../types/game';
import { sound } from '../utils/sound';

const DIFFICULTIES: GuessDifficultyConfig[] = [
  {
    id: 'easy',
    label: 'Easy',
    min: 1,
    max: 50,
    maxAttempts: 8,
    basePoints: 150,
    description: 'Relaxed range with generous attempts.',
  },
  {
    id: 'classic',
    label: 'Classic',
    min: 1,
    max: 100,
    maxAttempts: 7,
    basePoints: 300,
    description: 'Balanced 1–100 target matching binary search.',
  },
  {
    id: 'master',
    label: 'Master',
    min: 1,
    max: 500,
    maxAttempts: 9,
    basePoints: 550,
    description: 'Wide range requiring disciplined narrowing.',
  },
  {
    id: 'custom',
    label: 'Custom',
    min: 1,
    max: 250,
    maxAttempts: 8,
    basePoints: 350,
    description: 'Set your own minimum, maximum, and attempts.',
  },
];

interface NumberGuessGameProps {
  muted: boolean;
  onToggleMute: () => void;
  resetSignal: number;
  bestScore: number;
  currentStreak: number;
  onFinishRound: (result: {
    won: boolean;
    score: number;
    detail: string;
    accuracyLabel: string;
  }) => void;
}

function getTemperature(distance: number, span: number): GuessTemperature {
  if (distance === 0) return 'EXACT';
  const ratio = distance / Math.max(span, 1);
  if (ratio <= 0.04 || distance <= 2) return 'BOILING';
  if (ratio <= 0.12 || distance <= 8) return 'WARM';
  if (ratio <= 0.3) return 'COOL';
  return 'FREEZING';
}

function getTempStyle(temp: GuessTemperature): string {
  switch (temp) {
    case 'EXACT':
      return 'text-emerald-700';
    case 'BOILING':
      return 'text-rose-700';
    case 'WARM':
      return 'text-amber-700';
    case 'COOL':
      return 'text-sky-700';
    case 'FREEZING':
      return 'text-slate-600';
  }
}

function getTempLabel(temp: GuessTemperature): string {
  switch (temp) {
    case 'EXACT':
      return 'Exact Match';
    case 'BOILING':
      return 'Boiling Close';
    case 'WARM':
      return 'Warm';
    case 'COOL':
      return 'Cool';
    case 'FREEZING':
      return 'Freezing Far';
  }
}

export function NumberGuessGame({
  muted,
  onToggleMute,
  resetSignal,
  bestScore,
  currentStreak,
  onFinishRound,
}: NumberGuessGameProps) {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [selectedDiff, setSelectedDiff] = useState<GuessDifficultyId>('classic');
  const [customMin, setCustomMin] = useState<number>(1);
  const [customMax, setCustomMax] = useState<number>(250);
  const [customAttempts, setCustomAttempts] = useState<number>(8);

  const [activeConfig, setActiveConfig] = useState<GuessDifficultyConfig>(DIFFICULTIES[1]);
  const [target, setTarget] = useState<number>(50);
  const [inputValue, setInputValue] = useState<string>('');
  const [guesses, setGuesses] = useState<GuessEntry[]>([]);
  const [activeLow, setActiveLow] = useState<number>(1);
  const [activeHigh, setActiveHigh] = useState<number>(100);
  const [hintsRevealed, setHintsRevealed] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [roundScore, setRoundScore] = useState<number>(0);
  const [wonRound, setWonRound] = useState<boolean>(false);

  const lastResetRef = useRef(resetSignal);

  useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      setGameState('TITLE_MENU');
      setErrorMessage(null);
    }
  }, [resetSignal]);

  const resolvedSelectedConfig = useMemo<GuessDifficultyConfig>(() => {
    const preset = DIFFICULTIES.find((d) => d.id === selectedDiff) ?? DIFFICULTIES[1];
    if (selectedDiff !== 'custom') return preset;
    const safeMin = Math.max(0, Math.min(9990, Math.floor(customMin) || 0));
    const safeMax = Math.max(safeMin + 10, Math.min(10000, Math.floor(customMax) || safeMin + 10));
    const safeAttempts = Math.max(3, Math.min(20, Math.floor(customAttempts) || 8));
    const span = safeMax - safeMin + 1;
    const basePoints = Math.min(800, Math.max(150, Math.round(span * 1.5)));
    return {
      ...preset,
      min: safeMin,
      max: safeMax,
      maxAttempts: safeAttempts,
      basePoints,
    };
  }, [selectedDiff, customMin, customMax, customAttempts]);

  const startRound = useCallback(
    (cfg: GuessDifficultyConfig) => {
      const span = cfg.max - cfg.min + 1;
      const randomTarget = cfg.min + Math.floor(Math.random() * span);
      setActiveConfig(cfg);
      setTarget(randomTarget);
      setInputValue('');
      setGuesses([]);
      setActiveLow(cfg.min);
      setActiveHigh(cfg.max);
      setHintsRevealed([]);
      setErrorMessage(null);
      setRoundScore(0);
      setWonRound(false);
      setGameState('PLAYING');
      sound.tap();
    },
    []
  );

  const hintPenalty = hintsRevealed.length * 35;
  const potentialScore = Math.max(
    50,
    activeConfig.basePoints +
      (activeConfig.maxAttempts - guesses.length) * 35 -
      hintPenalty
  );

  const submitGuess = useCallback(() => {
    if (gameState !== 'PLAYING') return;
    const trimmed = inputValue.trim();
    if (!trimmed) {
      setErrorMessage(`Enter a number between ${activeLow} and ${activeHigh}.`);
      return;
    }
    const num = Number(trimmed);
    if (!Number.isInteger(num)) {
      setErrorMessage('Please enter a whole integer.');
      return;
    }
    if (num < activeConfig.min || num > activeConfig.max) {
      setErrorMessage(
        `Out of bounds: stay between ${activeConfig.min} and ${activeConfig.max}.`
      );
      return;
    }
    if (guesses.some((g) => g.value === num)) {
      setErrorMessage(`You already tried ${num}.`);
      return;
    }

    setErrorMessage(null);
    const span = activeConfig.max - activeConfig.min + 1;
    const distance = Math.abs(target - num);
    const temperature = getTemperature(distance, span);
    const direction =
      num === target ? 'EXACT' : num < target ? 'HIGHER' : 'LOWER';

    const entry: GuessEntry = {
      attempt: guesses.length + 1,
      value: num,
      direction,
      temperature,
      distance,
    };

    const nextGuesses = [entry, ...guesses];
    setGuesses(nextGuesses);
    setInputValue('');

    if (num < target) {
      setActiveLow((prev) => Math.max(prev, num + 1));
      sound.higher();
    } else if (num > target) {
      setActiveHigh((prev) => Math.min(prev, num - 1));
      sound.lower();
    }

    if (num === target) {
      const remainingAfterWin = activeConfig.maxAttempts - nextGuesses.length;
      const streakBonus = currentStreak * 25;
      const finalScore = Math.max(
        50,
        activeConfig.basePoints + remainingAfterWin * 40 - hintPenalty + streakBonus
      );
      setRoundScore(finalScore);
      setWonRound(true);
      setGameState('ROUND_SUMMARY');
      sound.victory();
      onFinishRound({
        won: true,
        score: finalScore,
        detail: `${activeConfig.label} (${activeConfig.min}–${activeConfig.max})`,
        accuracyLabel: `${nextGuesses.length}/${activeConfig.maxAttempts} tries`,
      });
      return;
    }

    if (nextGuesses.length >= activeConfig.maxAttempts) {
      setRoundScore(0);
      setWonRound(false);
      setGameState('ROUND_SUMMARY');
      sound.wrong();
      onFinishRound({
        won: false,
        score: 0,
        detail: `${activeConfig.label} (${activeConfig.min}–${activeConfig.max})`,
        accuracyLabel: `Target ${target}`,
      });
    }
  }, [
    gameState,
    inputValue,
    activeLow,
    activeHigh,
    activeConfig,
    guesses,
    target,
    currentStreak,
    hintPenalty,
    onFinishRound,
  ]);

  const revealHint = () => {
    if (hintsRevealed.length >= 2) return;
    sound.hint();
    if (hintsRevealed.length === 0) {
      const parity = target % 2 === 0 ? 'even' : 'odd';
      const digits = String(target).length;
      setHintsRevealed([
        `The target is an ${parity} number with ${digits} ${
          digits === 1 ? 'digit' : 'digits'
        }.`,
      ]);
    } else {
      const digitSum = String(target)
        .split('')
        .reduce((acc, ch) => acc + Number(ch), 0);
      const div3 = target % 3 === 0 ? 'is divisible by 3' : 'is not divisible by 3';
      const div5 = target % 5 === 0 ? 'ends in 0 or 5' : 'does not end in 0 or 5';
      setHintsRevealed((prev) => [
        ...prev,
        `Its digits sum to ${digitSum}, it ${div3}, and ${div5}.`,
      ]);
    }
  };

  const appendDigit = useCallback(
    (d: string) => {
      if (gameState !== 'PLAYING') return;
      sound.tap();
      setErrorMessage(null);
      setInputValue((prev) => {
        if (prev.length >= 5) return prev;
        if (prev === '0') return d;
        return prev + d;
      });
    },
    [gameState]
  );

  const backspace = useCallback(() => {
    if (gameState !== 'PLAYING') return;
    sound.tap();
    setErrorMessage(null);
    setInputValue((prev) => prev.slice(0, -1));
  }, [gameState]);

  const fillMidpoint = useCallback(() => {
    if (gameState !== 'PLAYING') return;
    sound.tap();
    setErrorMessage(null);
    const mid = Math.floor((activeLow + activeHigh) / 2);
    setInputValue(String(mid));
  }, [gameState, activeLow, activeHigh]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)
      ) {
        return;
      }
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspace();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submitGuess();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setInputValue('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, appendDigit, backspace, submitGuess]);

  // Visual Range percentages
  const totalSpan = Math.max(1, activeConfig.max - activeConfig.min);
  const lowPct = ((activeLow - activeConfig.min) / totalSpan) * 100;
  const highPct = ((activeHigh - activeConfig.min) / totalSpan) * 100;
  const activeWidthPct = Math.max(1.5, highPct - lowPct);

  const latestGuess = guesses[0] ?? null;
  const optimalTries = Math.ceil(Math.log2(activeConfig.max - activeConfig.min + 1));

  if (gameState === 'TITLE_MENU') {
    return (
      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 animate-pop">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-stretch">
          {/* Left Hero & Rules */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <div>
              <p className="text-xs font-medium text-blue-600">
                Mode 01 · Precision Deduction
              </p>
              <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
                Crack the Hidden Number
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Pinpoint the secret integer before your attempts run out. Every guess narrows the active range bar and reports both direction and proximity.
              </p>

              <div className="mt-6 border-t border-slate-100 pt-5 space-y-3 text-sm text-slate-600">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-medium text-slate-900">Selected Range</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {resolvedSelectedConfig.min} – {resolvedSelectedConfig.max}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-medium text-slate-900">Attempt Budget</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {resolvedSelectedConfig.maxAttempts} guesses
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-medium text-slate-900">Personal Best</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {bestScore} pts · {currentStreak} streak
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <button
                type="button"
                onClick={() => startRound(resolvedSelectedConfig)}
                className="w-full py-3 px-6 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                Start Game
              </button>
            </div>
          </div>

          {/* Right Difficulty Selector */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Choose Difficulty
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Wider ranges reward higher base points and speed bonuses.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {DIFFICULTIES.map((diff) => {
                  const isSelected = selectedDiff === diff.id;
                  return (
                    <button
                      key={diff.id}
                      type="button"
                      onClick={() => {
                        sound.tap();
                        setSelectedDiff(diff.id);
                      }}
                      className={`text-left p-4 rounded-xl border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-display text-base font-semibold text-slate-900">
                          {diff.label}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-slate-500">
                          {diff.id === 'custom'
                            ? `${resolvedSelectedConfig.min}–${resolvedSelectedConfig.max}`
                            : `${diff.min}–${diff.max}`}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {diff.description}
                      </p>
                      <div className="mt-3 text-xs font-medium text-slate-500 tabular-nums">
                        {diff.id === 'custom'
                          ? `${resolvedSelectedConfig.maxAttempts} tries · ${resolvedSelectedConfig.basePoints} base pts`
                          : `${diff.maxAttempts} tries · ${diff.basePoints} base pts`}
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedDiff === 'custom' && (
                <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-3 gap-4">
                  <label className="block">
                    <span className="text-xs font-medium text-slate-600">Minimum</span>
                    <input
                      type="number"
                      min={0}
                      max={9990}
                      value={customMin}
                      onChange={(e) => setCustomMin(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-600">Maximum</span>
                    <input
                      type="number"
                      min={10}
                      max={10000}
                      value={customMax}
                      onChange={(e) => setCustomMax(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-600">Attempts</span>
                    <input
                      type="number"
                      min={3}
                      max={20}
                      value={customAttempts}
                      onChange={(e) => setCustomAttempts(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (gameState === 'ROUND_SUMMARY') {
    return (
      <section className="mx-auto max-w-2xl px-4 py-10 sm:px-6 animate-pop">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <p
                className={`text-xs font-semibold ${
                  wonRound ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {wonRound ? 'Target Unlocked' : 'Out of Attempts'}
              </p>
              <h1 className="mt-1 font-display text-3xl font-bold text-slate-900">
                {wonRound
                  ? `Found ${target} in ${guesses.length} ${
                      guesses.length === 1 ? 'guess' : 'guesses'
                    }`
                  : `The secret number was ${target}`}
              </h1>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Round Score</div>
              <div className="font-mono text-3xl font-bold tabular-nums text-slate-900">
                {roundScore}
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-4 text-sm">
            <div>
              <div className="text-xs text-slate-500">Difficulty</div>
              <div className="mt-1 font-medium text-slate-900">
                {activeConfig.label} ({activeConfig.min}–{activeConfig.max})
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Attempts Used</div>
              <div className="mt-1 font-mono tabular-nums font-medium text-slate-900">
                {guesses.length} / {activeConfig.maxAttempts}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Binary Optimal</div>
              <div className="mt-1 font-mono tabular-nums font-medium text-slate-900">
                {optimalTries} guesses
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <h2 className="text-xs font-semibold text-slate-500">Guess Sequence</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {[...guesses].reverse().map((g) => (
                <div
                  key={g.attempt}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-mono tabular-nums ${
                    g.direction === 'EXACT'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-semibold'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  #{g.attempt}: {g.value}{' '}
                  {g.direction === 'HIGHER'
                    ? '↑'
                    : g.direction === 'LOWER'
                    ? '↓'
                    : '✓'}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => startRound(activeConfig)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Play Again
            </button>
            <button
              type="button"
              onClick={() => setGameState('TITLE_MENU')}
              className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Change Difficulty
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 animate-pop">
      {/* Unobtrusive Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
          <span className="font-display font-semibold text-slate-900">
            {activeConfig.label} Mode
          </span>
          <span className="text-slate-500 font-mono tabular-nums">
            Attempts Left: <strong className="text-slate-900">{activeConfig.maxAttempts - guesses.length}</strong> / {activeConfig.maxAttempts}
          </span>
          <span className="text-slate-500 font-mono tabular-nums">
            Score Pool: <strong className="text-slate-900">{potentialScore}</strong>
          </span>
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

      {/* Main Play Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Range Visualizer + Keypad */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          {/* Range Narrowing Track */}
          <div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-xs font-medium text-slate-500">
                Active Target Window
              </span>
              <span className="font-mono text-sm font-semibold tabular-nums text-blue-700">
                {activeLow} – {activeHigh}
              </span>
            </div>

            <div className="relative mt-3 h-4 w-full rounded-md bg-slate-100 overflow-hidden border border-slate-200">
              {/* Active narrowed window */}
              <div
                className="absolute top-0 bottom-0 bg-blue-600/20 border-x-2 border-blue-600 transition-all duration-200"
                style={{
                  left: `${lowPct}%`,
                  width: `${activeWidthPct}%`,
                }}
              />
              {/* Past guess tick markers */}
              {guesses.map((g) => {
                const posPct = ((g.value - activeConfig.min) / totalSpan) * 100;
                return (
                  <div
                    key={g.attempt}
                    title={`Guess #${g.attempt}: ${g.value}`}
                    className="absolute top-0 bottom-0 w-0.5 bg-slate-500"
                    style={{ left: `${posPct}%` }}
                  />
                );
              })}
            </div>

            <div className="mt-1.5 flex items-center justify-between font-mono text-xs tabular-nums text-slate-400">
              <span>{activeConfig.min}</span>
              <span>
                {activeHigh - activeLow + 1} possible{' '}
                {activeHigh - activeLow + 1 === 1 ? 'value' : 'values'} left
              </span>
              <span>{activeConfig.max}</span>
            </div>
          </div>

          {/* Feedback Strip */}
          <div className="mt-5 min-h-[56px] rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between gap-4">
            {latestGuess ? (
              <>
                <div className="flex items-center gap-3">
                  {latestGuess.direction === 'HIGHER' ? (
                    <ArrowUp className="w-5 h-5 text-amber-600 shrink-0" />
                  ) : latestGuess.direction === 'LOWER' ? (
                    <ArrowDown className="w-5 h-5 text-sky-600 shrink-0" />
                  ) : (
                    <Check className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {latestGuess.direction === 'HIGHER'
                        ? `Go higher than ${latestGuess.value}`
                        : `Go lower than ${latestGuess.value}`}
                    </div>
                    <div className="text-xs text-slate-500">
                      Attempt #{latestGuess.attempt}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold whitespace-nowrap ${getTempStyle(
                    latestGuess.temperature
                  )}`}
                >
                  {getTempLabel(latestGuess.temperature)}
                </span>
              </>
            ) : (
              <div className="text-sm text-slate-500">
                Enter any integer from{' '}
                <span className="font-mono font-medium text-slate-800">
                  {activeConfig.min}
                </span>{' '}
                to{' '}
                <span className="font-mono font-medium text-slate-800">
                  {activeConfig.max}
                </span>{' '}
                to begin narrowing down.
              </div>
            )}
          </div>

          {/* Input Display */}
          <div className="mt-5">
            <div className="flex items-stretch gap-3">
              <div
                aria-live="polite"
                className="flex-1 flex items-center justify-between rounded-lg border border-slate-300 bg-white px-4 py-3"
              >
                <span className="text-xs font-medium text-slate-400">Your Guess</span>
                <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-slate-900">
                  {inputValue || '—'}
                </span>
              </div>
              <button
                type="button"
                onClick={submitGuess}
                className="px-6 py-3 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                Submit Guess
              </button>
            </div>
            {errorMessage && (
              <p className="mt-2 text-xs font-medium text-rose-600" role="alert">
                {errorMessage}
              </p>
            )}
          </div>

          {/* Tactile Numpad */}
          <div className="mt-5 grid grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => appendDigit(digit)}
                className="h-12 rounded-lg border border-slate-200 bg-slate-50/70 font-mono text-lg font-semibold text-slate-900 hover:bg-slate-100 hover:border-slate-300 active:scale-[0.97] transition-all cursor-pointer"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={fillMidpoint}
              className="h-12 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
            >
              Midpoint ({Math.floor((activeLow + activeHigh) / 2)})
            </button>
            <button
              type="button"
              onClick={() => appendDigit('0')}
              className="h-12 rounded-lg border border-slate-200 bg-slate-50/70 font-mono text-lg font-semibold text-slate-900 hover:bg-slate-100 hover:border-slate-300 active:scale-[0.97] transition-all cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={backspace}
              aria-label="Backspace"
              className="h-12 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Keyboard shortcuts: type digits 0–9, Backspace to erase, Enter to submit.
          </p>
        </div>

        {/* Right: Hints + Guess History */}
        <div className="lg:col-span-5 space-y-6">
          {/* Smart Hints */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Tactical Hints
                </h2>
                <p className="text-xs text-slate-500">
                  Costs 35 pts from round bonus ({2 - hintsRevealed.length} left)
                </p>
              </div>
              <button
                type="button"
                disabled={hintsRevealed.length >= 2}
                onClick={revealHint}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                Use Hint
              </button>
            </div>

            {hintsRevealed.length > 0 ? (
              <ul className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                {hintsRevealed.map((hint, idx) => (
                  <li key={idx} className="text-sm text-slate-700 leading-relaxed">
                    <span className="font-mono text-xs font-semibold text-slate-400 mr-2">
                      H{idx + 1}.
                    </span>
                    {hint}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-slate-400">
                No hints revealed yet. Use one if the range feels wide.
              </p>
            )}
          </div>

          {/* Guess Log */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Guess History
              </h2>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {guesses.length} / {activeConfig.maxAttempts}
              </span>
            </div>

            {guesses.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-400">
                Your attempts will appear here in order.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {guesses.map((g) => (
                  <div
                    key={g.attempt}
                    className="flex items-center justify-between px-5 py-3 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs tabular-nums text-slate-400 w-6">
                        #{g.attempt}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {g.value}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="font-medium text-slate-700">
                        {g.direction === 'HIGHER'
                          ? '↑ Higher'
                          : g.direction === 'LOWER'
                          ? '↓ Lower'
                          : '✓ Exact'}
                      </span>
                      <span className={`font-medium w-24 text-right ${getTempStyle(g.temperature)}`}>
                        {getTempLabel(g.temperature)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
