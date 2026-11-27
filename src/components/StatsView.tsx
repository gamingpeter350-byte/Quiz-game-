import { useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { PlayerStats } from '../types/game';

interface StatsViewProps {
  stats: PlayerStats;
  onResetStats: () => void;
  onJumpToMode: (mode: 'guess' | 'quiz' | 'gauntlet') => void;
}

export function StatsView({ stats, onResetStats, onJumpToMode }: StatsViewProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);

  const winRate =
    stats.totalGames > 0
      ? Math.round((stats.totalWins / stats.totalGames) * 100)
      : 0;
  const quizAccuracy =
    stats.totalQuizAnswered > 0
      ? Math.round((stats.totalQuizCorrect / stats.totalQuizAnswered) * 100)
      : 0;

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 animate-pop">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            Player Statistics
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Personal bests, accuracy records, and recent rounds saved locally in your browser.
          </p>
        </div>

        {stats.totalGames > 0 && (
          <div className="flex items-center gap-2">
            {confirmingReset ? (
              <>
                <span className="text-sm text-slate-600 mr-1">Clear all records?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetStats();
                    setConfirmingReset(false);
                  }}
                  className="px-3 py-1.5 text-sm font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-slate-900 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Stats
              </button>
            )}
          </div>
        )}
      </div>

      {/* 4-Column KPI Strip */}
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Games Completed</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {stats.totalGames}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {stats.totalWins} wins · {winRate}% win rate
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Quiz Accuracy</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {quizAccuracy}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {stats.totalQuizCorrect} / {stats.totalQuizAnswered} questions
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Best Guess Streak</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {stats.bestGuessStreak}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Current streak: {stats.currentGuessStreak}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Best Quiz Streak</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {stats.bestQuizStreak}
          </div>
          <div className="mt-1 text-xs text-slate-500">Consecutive answers</div>
        </div>
      </div>

      {/* High Scores by Mode */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500">Number Guess Best</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {stats.highScoreGuess} pts
            </div>
          </div>
          <button
            type="button"
            onClick={() => onJumpToMode('guess')}
            className="px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Play
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500">Quiz Challenge Best</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {stats.highScoreQuiz} pts
            </div>
          </div>
          <button
            type="button"
            onClick={() => onJumpToMode('quiz')}
            className="px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Play
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500">Gauntlet Best</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {stats.highScoreGauntlet} pts
            </div>
          </div>
          <button
            type="button"
            onClick={() => onJumpToMode('gauntlet')}
            className="px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Play
          </button>
        </div>
      </div>

      {/* Match History */}
      <div className="mt-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Recent Rounds
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            Last {stats.history.length} recorded
          </span>
        </div>

        {stats.history.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Trophy className="mx-auto w-8 h-8 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-700">
              No rounds played yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Finish a Number Guess, Quiz, or Gauntlet round to record your score here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Mode</th>
                  <th className="px-5 py-3">Details</th>
                  <th className="px-5 py-3">Outcome</th>
                  <th className="px-5 py-3">Efficiency</th>
                  <th className="px-5 py-3 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.history.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                      {item.mode}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">
                      {item.detail}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          item.won ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {item.won ? 'Cleared' : 'Missed'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {item.accuracyLabel}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {item.score}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
