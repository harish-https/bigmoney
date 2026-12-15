import React from 'react';
import { motion } from 'framer-motion';
import { Check, Dices } from 'lucide-react';
import type { GameState, PlayerState } from '../../shared/types';
import { ChartTooltip } from './ChartTooltip';
import { RetroAvatar } from './RetroArt';

export function TurnIndicatorBanner({
  game,
  myPlayerId,
  reducedMotion,
}: {
  game: GameState;
  myPlayerId: string;
  reducedMotion: boolean;
}) {
  const isSetup = game.phase === 'SETUP_STARTUP_CHOICE';
  const currentIndex = isSetup ? game.setupPickerIndex : game.activePlayerIndex;
  const currentPlayer: PlayerState | undefined = game.players[currentIndex];
  const nextPlayer: PlayerState | undefined =
    game.players[(currentIndex + 1) % game.players.length];
  const isMyTurn = currentPlayer?.id === myPlayerId;

  if (game.phase === 'GAME_OVER') {
    return null;
  }

  return (
    <div className="px-3 sm:px-5 pt-2.5 space-y-2 relative z-20">
      {/* Main Turn Banner */}
      <div
        className={`rounded-2xl px-4 py-2.5 border-2 flex flex-wrap items-center justify-between gap-3 transition-all ${
          isMyTurn
            ? 'bg-gradient-to-r from-amber-500/25 via-amber-400/20 to-emerald-900/60 border-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.35)]'
            : 'bg-[#061810]/90 border-emerald-700/50'
        }`}
      >
        <div className="flex items-center gap-3">
          {isMyTurn ? (
            <motion.div
              animate={
                reducedMotion
                  ? undefined
                  : { scale: [1, 1.04, 1], opacity: [0.92, 1, 0.92] }
              }
              transition={{ duration: 1.8, repeat: Infinity }}
              className="flex items-center gap-2.5"
            >
              <span className="w-3 h-3 rounded-full bg-amber-300 shadow-[0_0_12px_#fde047]" />
              <span className="font-display text-xl sm:text-2xl gold-text drop-shadow-[0_0_16px_rgba(251,191,36,0.65)]">
                YOUR TURN
              </span>
            </motion.div>
          ) : (
            <div className="flex items-center gap-2.5">
              {currentPlayer && (
                <RetroAvatar avatar={currentPlayer.avatar} size={32} />
              )}
              <span className="font-retro font-bold text-sm sm:text-base text-emerald-100">
                {currentPlayer?.name ?? 'Player'} is playing…
              </span>
              <motion.span
                animate={reducedMotion ? undefined : { rotate: [0, 18, -18, 0] }}
                transition={{ duration: 1.4, repeat: Infinity }}
                className="text-amber-300"
              >
                <Dices size={18} />
              </motion.span>
            </div>
          )}
        </div>

        {/* Turn Order Ribbon */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200/65 mr-1 hidden sm:inline">
            Turn Order:
          </span>
          {game.players.map((p, idx) => {
            const active = idx === currentIndex;
            const upNext =
              game.players.length > 1 && p.id === nextPlayer?.id && !active;

            return (
              <div
                key={p.id}
                className={`relative flex items-center gap-1 px-2 py-1 rounded-full border transition ${
                  active
                    ? 'bg-amber-400/20 border-amber-300 text-amber-100'
                    : upNext
                      ? 'bg-emerald-950/90 border-emerald-500/45 text-emerald-200/90'
                      : 'bg-[#04110b]/70 border-emerald-800/40 text-emerald-200/55'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="turn-order-marker"
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-amber-300 border border-emerald-950"
                  />
                )}
                <RetroAvatar avatar={p.avatar} size={22} />
                <span className="text-[11px] font-bold max-w-[64px] truncate">
                  {p.id === myPlayerId ? 'You' : p.name}
                </span>
                {upNext && (
                  <span className="text-[9px] font-black uppercase px-1 rounded bg-emerald-700/70 text-emerald-100">
                    Next
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const TURN_STEPS = [
  '1. Roll',
  '2. Industry',
  '3. Reroll',
  '4. Collect',
  '5. Buy (opt.)',
  '6. End turn',
] as const;

export function StepTrackerBar({
  game,
  myPlayerId,
}: {
  game: GameState;
  myPlayerId: string;
}) {
  const activePlayer = game.players[game.activePlayerIndex];
  const isMyTurn =
    game.phase === 'SETUP_STARTUP_CHOICE'
      ? game.players[game.setupPickerIndex]?.id === myPlayerId
      : activePlayer?.id === myPlayerId;

  if (game.phase === 'GAME_OVER') return null;

  let activeStepIndex = 0;
  let instruction = '';

  if (game.phase === 'SETUP_STARTUP_CHOICE') {
    const picker = game.players[game.setupPickerIndex];
    activeStepIndex = 0;
    instruction =
      picker?.id === myPlayerId
        ? 'Choose 1 free Start-Up Asset to place in your tableau.'
        : `Watching ${picker?.name ?? 'player'} pick a Start-Up Asset…`;
  } else if (!isMyTurn && game.phase !== 'BIZ_NEWS_CHOICE') {
    if (game.phase === 'TURN_START') activeStepIndex = 0;
    else if (game.phase === 'NUMBER_REROLLS') activeStepIndex = 2;
    else if (game.phase === 'BUY_OR_PASS') activeStepIndex = 4;
    instruction = `Watching ${activePlayer?.name ?? 'player'}…`;
  } else if (game.phase === 'TURN_START') {
    activeStepIndex = 0;
    instruction = 'Tap ROLL ALL 6 DICE to roll the Industry Die and Number Dice.';
  } else if (game.phase === 'BIZ_NEWS_CHOICE') {
    activeStepIndex = 1;
    const pendingMine = game.pendingChoices.some(
      (c) => c.playerId === myPlayerId,
    );
    instruction = pendingMine
      ? 'Pick an option in the Biz News tie-breaker popup.'
      : 'Waiting for tied player(s) to resolve Biz News…';
  } else if (game.phase === 'NUMBER_REROLLS') {
    const rollsLeft = Math.max(0, 3 - game.dice.rollsUsed);
    const allKept = game.dice.keptNumberDice.every(Boolean);
    if (rollsLeft > 0 && !allKept) {
      activeStepIndex = 2;
      instruction = `Tap dice to keep them, then Reroll (${rollsLeft} left) or Keep & Collect ($${game.dice.lastEvaluation?.payout ?? 0}Z).`;
    } else {
      activeStepIndex = 3;
      instruction = `Tap Keep & Collect ($${game.dice.lastEvaluation?.payout ?? 0}Z) to claim your dice payout.`;
    }
  } else if (game.phase === 'BUY_OR_PASS') {
    activeStepIndex = 4;
    instruction =
      'Pick a glowing green card in The Market to buy, or tap End Turn.';
  }

  return (
    <div className="px-3 sm:px-5 pt-2 relative z-20">
      <div className="rounded-2xl bg-[#061810]/95 border border-amber-400/40 px-3 sm:px-4 py-2.5 shadow-lg">
        {/* Progress Steps */}
        <div className="flex items-center justify-between gap-1 overflow-x-auto pb-1.5">
          {TURN_STEPS.map((label, idx) => {
            const done =
              game.phase !== 'SETUP_STARTUP_CHOICE' && idx < activeStepIndex;
            const current =
              game.phase !== 'SETUP_STARTUP_CHOICE' && idx === activeStepIndex;

            return (
              <React.Fragment key={label}>
                <div
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 border transition ${
                    current
                      ? 'bg-amber-400 text-emerald-950 border-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                      : done
                        ? 'bg-emerald-600/35 text-emerald-200 border-emerald-400/50'
                        : 'bg-[#04110b] text-emerald-200/45 border-emerald-800/40'
                  }`}
                >
                  {done && <Check size={12} strokeWidth={3} />}
                  <span>{label}</span>
                </div>
                {idx < TURN_STEPS.length - 1 && (
                  <div
                    className={`h-0.5 flex-1 min-w-[10px] rounded-full ${
                      done ? 'bg-emerald-400/60' : 'bg-emerald-900/70'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}

          <div className="ml-1 shrink-0">
            <ChartTooltip
              title="Turn Sequence"
              text="1) Roll all 6 dice. 2) Industry Die resolves immediately (roller first, clockwise; or Biz News if piggy bank). 3) Keep & reroll Number Dice up to 2 times. 4) Collect highest combo. 5) Optionally buy 1 Asset from The Market, then end turn."
            />
          </div>
        </div>

        {/* One-line dynamic instruction */}
        <div className="text-xs sm:text-sm font-semibold text-amber-100/95 flex items-center gap-2 pt-1 border-t border-amber-400/15">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          <span>{instruction}</span>
        </div>
      </div>
    </div>
  );
}
