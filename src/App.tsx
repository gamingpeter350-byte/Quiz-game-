/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { GauntletGame } from './components/GauntletGame';
import { Header } from './components/Header';
import { NumberGuessGame } from './components/NumberGuessGame';
import { QuizGame } from './components/QuizGame';
import { StatsView } from './components/StatsView';
import { GameTab, PlayerStats } from './types/game';
import { sound } from './utils/sound';
import {
  appendMatchRecord,
  clearStats,
  loadMutedPref,
  loadStats,
  saveMutedPref,
} from './utils/storage';

export default function App() {
  const [activeTab, setActiveTab] = useState<GameTab>('guess');
  const [stats, setStats] = useState<PlayerStats>(() => loadStats());
  const [muted, setMuted] = useState<boolean>(() => loadMutedPref());
  const [resetSignal, setResetSignal] = useState<number>(0);

  useEffect(() => {
    sound.setMuted(muted);
  }, [muted]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      sound.setMuted(next);
      saveMutedPref(next);
      return next;
    });
  }, []);

  const handleSelectTab = useCallback((tab: GameTab) => {
    sound.tap();
    setActiveTab(tab);
  }, []);

  const handleNewGame = useCallback(() => {
    sound.tap();
    if (activeTab === 'stats') {
      setActiveTab('guess');
    }
    setResetSignal((s) => s + 1);
  }, [activeTab]);

  const handleFinishGuess = useCallback(
    (result: {
      won: boolean;
      score: number;
      detail: string;
      accuracyLabel: string;
    }) => {
      setStats((prev) =>
        appendMatchRecord(prev, {
          mode: 'Number Guess',
          detail: result.detail,
          score: result.score,
          won: result.won,
          accuracyLabel: result.accuracyLabel,
        })
      );
    },
    []
  );

  const handleFinishQuiz = useCallback(
    (result: {
      won: boolean;
      score: number;
      detail: string;
      accuracyLabel: string;
      quizAnswered: number;
      quizCorrect: number;
      quizBestStreak: number;
    }) => {
      setStats((prev) =>
        appendMatchRecord(
          prev,
          {
            mode: 'Quiz Challenge',
            detail: result.detail,
            score: result.score,
            won: result.won,
            accuracyLabel: result.accuracyLabel,
          },
          {
            quizAnswered: result.quizAnswered,
            quizCorrect: result.quizCorrect,
            quizBestStreak: result.quizBestStreak,
          }
        )
      );
    },
    []
  );

  const handleFinishGauntlet = useCallback(
    (result: {
      won: boolean;
      score: number;
      detail: string;
      accuracyLabel: string;
      quizAnswered: number;
      quizCorrect: number;
    }) => {
      setStats((prev) =>
        appendMatchRecord(
          prev,
          {
            mode: 'Gauntlet',
            detail: result.detail,
            score: result.score,
            won: result.won,
            accuracyLabel: result.accuracyLabel,
          },
          {
            quizAnswered: result.quizAnswered,
            quizCorrect: result.quizCorrect,
          }
        )
      );
    },
    []
  );

  const handleResetStats = useCallback(() => {
    sound.tap();
    setStats(clearStats());
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onNewGame={handleNewGame}
      />

      <main className="flex-1">
        {activeTab === 'guess' && (
          <NumberGuessGame
            muted={muted}
            onToggleMute={handleToggleMute}
            resetSignal={resetSignal}
            bestScore={stats.highScoreGuess}
            currentStreak={stats.currentGuessStreak}
            onFinishRound={handleFinishGuess}
          />
        )}

        {activeTab === 'quiz' && (
          <QuizGame
            muted={muted}
            onToggleMute={handleToggleMute}
            resetSignal={resetSignal}
            bestScore={stats.highScoreQuiz}
            bestStreak={stats.bestQuizStreak}
            onFinishQuiz={handleFinishQuiz}
          />
        )}

        {activeTab === 'gauntlet' && (
          <GauntletGame
            muted={muted}
            onToggleMute={handleToggleMute}
            resetSignal={resetSignal}
            bestScore={stats.highScoreGauntlet}
            onFinishGauntlet={handleFinishGauntlet}
          />
        )}

        {activeTab === 'stats' && (
          <StatsView
            stats={stats}
            onResetStats={handleResetStats}
            onJumpToMode={(mode) => setActiveTab(mode)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <span>Numina · Number Guessing &amp; Quiz Game</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleSelectTab('guess')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Number Guess
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('quiz')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Quiz
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('gauntlet')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Gauntlet
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('stats')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Stats
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
