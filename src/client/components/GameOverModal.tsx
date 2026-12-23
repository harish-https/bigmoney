import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Crown, LogOut, RotateCcw, Users } from 'lucide-react';
import type { WinnerStanding } from '../../shared/types';
import { AnimatedCash } from './MoneyComponents';
import { RetroAvatar } from './RetroArt';

export function GameOverModal({
  standings,
  endReason,
  isHost,
  canPlayAgain,
  reducedMotion,
  onPlayAgain,
  onBackToLobby,
  onLeaveRoom,
}: {
  standings: WinnerStanding[];
  endReason: 'BANK_EMPTY' | 'ASSET_CARDS_SOLD_OUT' | null;
  isHost: boolean;
  canPlayAgain: boolean;
  reducedMotion: boolean;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
  onLeaveRoom: () => void;
}) {
  useEffect(() => {
    if (reducedMotion) return;
    try {
      confetti({
        particleCount: 95,
        spread: 75,
        origin: { y: 0.55 },
        colors: ['#fbbf24', '#fef08a', '#e5b84b', '#4ade80'],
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
        className="w-full max-w-lg rounded-3xl board-surface p-5 sm:p-6 text-center max-h-[92dvh] flex flex-col"
      >
        <div className="inline-flex self-center items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-200 text-xs font-bold mb-2">
          {endReason === 'BANK_EMPTY'
            ? 'THE BANK RAN OUT OF BILLS!'
            : 'ALL ASSET CARDS SOLD OUT (CUSTOM RULE)!'}
        </div>

        <h2 className="font-display text-3xl sm:text-4xl gold-text mb-1">
          {isTie ? 'SHARED VICTORY!' : 'BIG MONEY WINNER!'}
        </h2>
        <p className="text-sm text-emerald-200/85 mb-4">
          {winners.map((w) => w.name).join(' & ')} {isTie ? 'tie' : 'wins'} with{' '}
          <span className="font-bold text-amber-300">
            ${winners[0]?.cash ?? 0}Z
          </span>{' '}
          (cash only counts!)
        </p>

        <div className="space-y-2 mb-5 text-left overflow-y-auto pr-1 max-h-[45dvh]">
          {standings.map((s) => (
            <div
              key={s.playerId}
              className={`flex items-center justify-between p-3 rounded-2xl border ${
                s.isWinner
                  ? 'bg-amber-400/20 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.25)]'
                  : 'bg-[#05140d] border-amber-500/25'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-display text-lg w-7 text-center text-amber-300 shrink-0">
                  #{s.rank}
                </span>
                <div className="rounded-full ring-1 ring-amber-300/70">
                  <RetroAvatar avatar={s.avatar} size={38} />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-amber-50 flex items-center gap-1.5 truncate">
                    <span className="truncate">{s.name}</span>
                    {s.isWinner && (
                      <Crown size={15} className="text-amber-300 shrink-0" />
                    )}
                  </div>
                  <div className="text-xs text-emerald-200/65">
                    {s.assetCount} Asset {s.assetCount === 1 ? 'card' : 'cards'} (not counted)
                  </div>
                </div>
              </div>

              <div className="font-display text-2xl cash-embossed shrink-0 ml-2">
                <AnimatedCash value={s.cash} />
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2.5 mt-auto">
          {isHost ? (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={!canPlayAgain}
                title={
                  canPlayAgain
                    ? 'Start a new round with remaining players'
                    : 'Need at least 2 players in room to Play Again'
                }
                onClick={onPlayAgain}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-display text-sm tracking-wider btn-gloss-gold disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RotateCcw size={16} /> PLAY AGAIN
              </button>
              <button
                type="button"
                onClick={onBackToLobby}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-display text-sm tracking-wider bg-emerald-900/90 text-amber-200 border border-amber-400/50 hover:bg-emerald-800"
              >
                <Users size={16} /> BACK TO LOBBY
              </button>
            </div>
          ) : (
            <p className="text-xs text-emerald-200/75 mb-1">
              Waiting for host to start another round or return to lobby…
            </p>
          )}

          {/* Confirm-free Leave Room button for every player at match end */}
          <button
            type="button"
            onClick={onLeaveRoom}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-display text-xs tracking-wider bg-red-950/75 text-red-100 border border-red-400/50 hover:bg-red-900/80"
          >
            <LogOut size={15} /> LEAVE ROOM
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
