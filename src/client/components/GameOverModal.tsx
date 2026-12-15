import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Crown, RotateCcw, Users } from 'lucide-react';
import type { WinnerStanding } from '../../shared/types';
import { AnimatedCash } from './MoneyComponents';
import { RetroAvatar } from './RetroArt';

export function GameOverModal({
  standings,
  endReason,
  isHost,
  reducedMotion,
  onPlayAgain,
  onBackToLobby,
}: {
  standings: WinnerStanding[];
  endReason: 'BANK_EMPTY' | 'ASSET_CARDS_SOLD_OUT' | null;
  isHost: boolean;
  reducedMotion: boolean;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}) {
  useEffect(() => {
    if (reducedMotion) return;
    try {
      confetti({
        particleCount: 95,
        spread: 75,
        origin: { y: 0.55 },
        colors: ['#fbbf24', '#4ade80', '#fef08a', '#16a34a'],
      });
    } catch {
      // Ignore in headless environments
    }
  }, [reducedMotion]);

  const winners = standings.filter((s) => s.isWinner);
  const isTie = winners.length > 1;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ scale: 0.9, y: 16 }}
        animate={{ scale: 1, y: 0 }}
        className="w-full max-w-lg rounded-3xl bg-gradient-to-b from-[#0b2a1d] to-[#04110b] gold-border p-6 text-center"
      >
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-bold mb-3">
          {endReason === 'BANK_EMPTY'
            ? 'THE BANK RAN OUT OF BILLS!'
            : 'ALL ASSET CARDS SOLD OUT (CUSTOM RULE)!'}
        </div>

        <h2 className="font-display text-3xl sm:text-4xl gold-text mb-1">
          {isTie ? 'SHARED VICTORY!' : 'BIG MONEY WINNER!'}
        </h2>
        <p className="text-sm text-emerald-200/80 mb-5">
          {winners.map((w) => w.name).join(' & ')} {isTie ? 'tie' : 'wins'} with{' '}
          <span className="font-bold text-amber-300">
            ${winners[0]?.cash ?? 0}Z
          </span>{' '}
          (cash only counts!)
        </p>

        <div className="space-y-2.5 mb-6 text-left">
          {standings.map((s) => (
            <div
              key={s.playerId}
              className={`flex items-center justify-between p-3 rounded-2xl border ${
                s.isWinner
                  ? 'bg-amber-400/20 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.25)]'
                  : 'bg-[#05140d] border-emerald-800/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="font-display text-lg w-7 text-center text-amber-300">
                  #{s.rank}
                </span>
                <RetroAvatar avatar={s.avatar} size={40} />
                <div>
                  <div className="font-bold text-amber-50 flex items-center gap-1.5">
                    {s.name}
                    {s.isWinner && <Crown size={15} className="text-amber-300" />}
                  </div>
                  <div className="text-xs text-emerald-200/65">
                    {s.assetCount} Asset cards (not counted)
                  </div>
                </div>
              </div>

              <div className="font-display text-2xl text-emerald-300">
                <AnimatedCash value={s.cash} />
              </div>
            </div>
          ))}
        </div>

        {isHost ? (
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-display text-sm tracking-wider text-emerald-950 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-500 border border-amber-100 shadow-[0_4px_0_#92400e]"
            >
              <RotateCcw size={16} /> PLAY AGAIN
            </button>
            <button
              type="button"
              onClick={onBackToLobby}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-display text-sm tracking-wider bg-emerald-900/80 text-amber-200 border border-amber-400/40 hover:bg-emerald-800"
            >
              <Users size={16} /> BACK TO LOBBY
            </button>
          </div>
        ) : (
          <p className="text-xs text-emerald-200/75">
            Waiting for host to start another round or return to lobby…
          </p>
        )}
      </motion.div>
    </motion.div>
  );
}
