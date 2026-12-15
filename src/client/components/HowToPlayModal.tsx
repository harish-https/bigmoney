import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { IndustryIcon } from './RetroArt';

interface WalkthroughStep {
  title: string;
  subtitle: string;
  body: string;
  visual: 'startup' | 'roll' | 'industry' | 'reroll' | 'buy' | 'end';
}

const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    title: '1. Pick a Free Start-Up',
    subtitle: '0–5s · Setup',
    body: 'Every player begins with $0Z and picks 1 free green-backed Start-Up Asset. Unchosen Start-Ups are removed.',
    visual: 'startup',
  },
  {
    title: '2. Roll All 6 Dice',
    subtitle: '5–10s · Turn Start',
    body: 'Roll 5 Number Dice and 1 fixed Industry Die. The Industry Die is never rerolled or locked.',
    visual: 'roll',
  },
  {
    title: '3. Industry Die Pays First',
    subtitle: '10–15s · Collect or Biz News',
    body: 'If an Industry rolls, ALL owners collect (roller first, then clockwise) plus Industry Bonus for 2+ cards. Paid Stocks are discarded! Piggy Bank triggers Biz News.',
    visual: 'industry',
  },
  {
    title: '4. Reroll Number Dice',
    subtitle: '15–20s · Up to 3 Rolls',
    body: 'Tap Number Dice to lock them, then reroll the rest up to 2 times. Only your single highest combo pays out ($5Z to $30Z).',
    visual: 'reroll',
  },
  {
    title: '5. Buy 1 Asset (Optional)',
    subtitle: '20–25s · Grow Your Empire',
    body: 'Spend Zillions to buy 1 face-up Asset from The Market, then pass the dice clockwise.',
    visual: 'buy',
  },
  {
    title: '6. Last Bill Ends the Game!',
    subtitle: '25–30s · Most Cash Wins',
    body: 'The moment the last bill leaves the Bank (or Market sells out if Custom Rule is ON), the game ends immediately. Most cash wins!',
    visual: 'end',
  },
];

export function HowToPlayModal({
  open,
  reducedMotion,
  onClose,
}: {
  open: boolean;
  reducedMotion: boolean;
  onClose: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!open) {
      setStepIdx(0);
      setPlaying(true);
      return;
    }
    if (!playing) return;
    const timer = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % WALKTHROUGH_STEPS.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [open, playing]);

  const step = WALKTHROUGH_STEPS[stepIdx];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-gradient-to-b from-[#0b2a1d] to-[#04110b] gold-border p-5 sm:p-6"
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300/80">
                  30-Second Animated Guide
                </div>
                <h2 className="font-display text-xl gold-text">
                  HOW TO PLAY BIG MONEY
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg bg-emerald-950 text-amber-200 hover:bg-emerald-900"
              >
                <X size={18} />
              </button>
            </div>

            {/* 30s Chapter Progress Bars */}
            <div className="grid grid-cols-6 gap-1.5 mb-4">
              {WALKTHROUGH_STEPS.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  className="h-2 rounded-full bg-emerald-950 overflow-hidden border border-amber-400/25"
                  aria-label={`Jump to step ${idx + 1}`}
                >
                  <motion.div
                    className="h-full bg-amber-400"
                    initial={false}
                    animate={{
                      width:
                        idx < stepIdx
                          ? '100%'
                          : idx === stepIdx
                            ? '100%'
                            : '0%',
                    }}
                    transition={{
                      duration:
                        idx === stepIdx && playing && !reducedMotion ? 5 : 0.2,
                      ease: 'linear',
                    }}
                  />
                </button>
              ))}
            </div>

            {/* Animated Stage */}
            <div className="h-36 rounded-2xl bg-[#04110b] border border-amber-400/35 flex items-center justify-center p-4 mb-4 overflow-hidden relative">
              <AnimatePresence mode="wait">
                <motion.div
                  key={step.visual}
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
                  transition={{ duration: 0.28 }}
                  className="flex items-center justify-center gap-4 text-center"
                >
                  {step.visual === 'startup' && (
                    <div className="flex gap-2">
                      {(['Sports', 'Food', 'Travel'] as const).map((ind, i) => (
                        <motion.div
                          key={ind}
                          animate={
                            reducedMotion ? undefined : { y: i === 1 ? -8 : 0 }
                          }
                          className="w-16 h-20 rounded-xl bg-emerald-50 border-2 border-emerald-600 flex flex-col items-center justify-center text-zinc-900 shadow-lg"
                        >
                          <IndustryIcon face={ind} size={24} />
                          <span className="text-[10px] font-black mt-1">$5Z</span>
                        </motion.div>
                      ))}
                    </div>
                  )}

                  {step.visual === 'roll' && (
                    <div className="flex items-center gap-2">
                      {[2, 5, 5, 3, 6].map((n, i) => (
                        <motion.div
                          key={i}
                          animate={
                            reducedMotion ? undefined : { rotate: [0, 12, -8, 0] }
                          }
                          transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.1 }}
                          className="w-10 h-10 rounded-lg bg-[#fdf6e3] text-zinc-900 font-display flex items-center justify-center border-2 border-amber-500"
                        >
                          {n}
                        </motion.div>
                      ))}
                      <div className="w-11 h-11 rounded-lg bg-zinc-950 border-2 border-amber-400 flex items-center justify-center">
                        <IndustryIcon face="Technology" size={24} />
                      </div>
                    </div>
                  )}

                  {step.visual === 'industry' && (
                    <div className="flex items-center gap-4">
                      <IndustryIcon face="Food" size={38} />
                      <motion.div
                        animate={reducedMotion ? undefined : { scale: [1, 1.12, 1] }}
                        transition={{ duration: 1.1, repeat: Infinity }}
                        className="px-4 py-2 rounded-full bg-emerald-400 text-emerald-950 font-display text-lg"
                      >
                        +$15Z + BONUS!
                      </motion.div>
                      <IndustryIcon face="BizNews" size={34} />
                    </div>
                  )}

                  {step.visual === 'reroll' && (
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex gap-2">
                        {[6, 6, 6, 2, 2].map((n, i) => (
                          <div
                            key={i}
                            className={`w-10 h-10 rounded-lg font-display flex items-center justify-center border-2 ${
                              i < 3
                                ? 'bg-amber-200 text-emerald-950 border-amber-400 -translate-y-1.5'
                                : 'bg-[#fdf6e3] text-zinc-900 border-amber-600'
                            }`}
                          >
                            {n}
                          </div>
                        ))}
                      </div>
                      <span className="text-xs font-bold text-amber-300">
                        Full House → +$15Z!
                      </span>
                    </div>
                  )}

                  {step.visual === 'buy' && (
                    <div className="flex items-center gap-3">
                      <div className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-display text-sm">
                        $15Z →
                      </div>
                      <div className="w-24 h-24 rounded-xl bg-[#fdf6e3] border-2 border-emerald-400 ring-4 ring-emerald-400/50 p-2 text-zinc-900 flex flex-col items-center justify-center">
                        <IndustryIcon face="Food" size={26} />
                        <span className="text-[10px] font-black mt-1">
                          Candy Factory
                        </span>
                      </div>
                    </div>
                  )}

                  {step.visual === 'end' && (
                    <div className="flex flex-col items-center gap-1">
                      <span className="font-display text-2xl gold-text">
                        BANK EMPTY = GAME OVER
                      </span>
                      <span className="text-xs font-bold text-emerald-300">
                        Most Cash ($Z) Wins! Ties Share Victory.
                      </span>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="mb-4">
              <div className="text-xs font-bold text-amber-300">
                {step.subtitle}
              </div>
              <h3 className="font-display text-lg text-white mb-1">
                {step.title}
              </h3>
              <p className="text-sm text-emerald-100/85 leading-relaxed">
                {step.body}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setStepIdx(
                      (i) =>
                        (i - 1 + WALKTHROUGH_STEPS.length) %
                        WALKTHROUGH_STEPS.length,
                    )
                  }
                  className="p-2 rounded-xl bg-emerald-950 border border-amber-400/35 text-amber-200 hover:bg-emerald-900"
                  aria-label="Previous step"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-950 border border-amber-400/35 text-amber-200 text-xs font-bold"
                >
                  {playing ? <Pause size={14} /> : <Play size={14} />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStepIdx((i) => (i + 1) % WALKTHROUGH_STEPS.length)
                  }
                  className="p-2 rounded-xl bg-emerald-950 border border-amber-400/35 text-amber-200 hover:bg-emerald-900"
                  aria-label="Next step"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl font-display text-xs btn-gloss-gold"
              >
                GOT IT!
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
